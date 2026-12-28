"use server";

import Anthropic from "@anthropic-ai/sdk";
import { and, asc, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  blocks,
  exercises,
  workoutSessions,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
} from "@/db/schema";
import { isDateString, localToInstant, TIME_RE, todayLocal } from "@/lib/dates";
import { findByName, sameExercise, type PresetExercise, type ScannedWorkout, type WorkoutInput } from "@/lib/workouts";
import type { ActionResult } from "./planner-actions";
import { readWorkout, type ScreenshotImage } from "./read-workout";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const fail = (error: string): ActionResult<never> => ({ ok: false, error });

function refresh() {
  revalidatePath("/", "layout");
}

/** Finds exercises by name and equipment, and adds the ones that don't exist yet. */
async function exerciseFinder(tx: Tx) {
  const known = await tx.select().from(exercises);
  return async (name: string, equipment: string | null) => {
    const found = known.find((e) => sameExercise(e, { name, equipment }));
    if (found) return found.id;
    const [added] = await tx.insert(exercises).values({ name, equipment }).returning();
    known.push(added);
    return added.id;
  };
}

/* ---------- Screenshots ---------- */

const MAX_IMAGES = 8;
const IMAGE_TYPES: string[] = ["image/jpeg", "image/png", "image/webp"] satisfies ScreenshotImage["mediaType"][];

/** Reads a workout from screenshots. Nothing is saved, and the images aren't kept here. */
export async function scanWorkout(form: FormData): Promise<ActionResult<ScannedWorkout>> {
  const files = form.getAll("image").filter((f) => f instanceof File);
  if (files.length === 0) return fail("Pick at least one screenshot");
  if (files.length > MAX_IMAGES) return fail(`Pick at most ${MAX_IMAGES} screenshots`);
  if (files.some((f) => !IMAGE_TYPES.includes(f.type))) return fail("Those files aren't images");

  try {
    const images = await Promise.all(
      files.map(async (f) => ({
        mediaType: f.type as ScreenshotImage["mediaType"],
        base64: Buffer.from(await f.arrayBuffer()).toString("base64"),
      })),
    );
    const workout = await readWorkout(images, todayLocal());
    if (!workout) return fail("No sets found. Use the screenshots that list each exercise");
    return { ok: true, data: workout };
  } catch (error) {
    console.error("Reading workout screenshots failed:", error);
    return fail(scanError(error));
  }
}

function scanError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "The Claude API key doesn't work. Check ANTHROPIC_API_KEY";
  if (error instanceof Anthropic.RateLimitError) return "Claude is busy. Try again in a minute";
  if (error instanceof Anthropic.APIConnectionError) return "Couldn't reach Claude. Try again";
  if (error instanceof Anthropic.APIError) return "Claude couldn't read the screenshots. Try again";
  if (!process.env.ANTHROPIC_API_KEY) return "Screenshot import needs ANTHROPIC_API_KEY to be set";
  return "Couldn't read the screenshots. Try again";
}

/* ---------- Validation ---------- */

const exerciseName = z.string().trim().min(1, "Every exercise needs a name").max(120);
const equipmentName = z
  .string()
  .trim()
  .max(80)
  .nullable()
  .transform((v) => v || null);
const weight = z.number("Check the weights").min(0, "Weights can't be negative").max(2000, "That weight is too high");
const reps = z.number("Every set needs reps").int("Reps must be whole numbers").min(1, "Every set needs reps").max(1000);

/* ---------- Presets ---------- */

const presetSchema = z
  .array(
    z.object({
      name: exerciseName,
      equipment: equipmentName,
      sets: z.number("Fill in the sets").int("Sets must be whole numbers").min(1, "Fill in the sets").max(20, "That's too many sets"),
      reps,
      weightKg: weight.nullable(),
    }),
  )
  .min(1, "Add an exercise");

/** Replaces the exercises of a preset workout. Past workouts keep theirs. */
export async function savePreset(id: number, raw: PresetExercise[]): Promise<ActionResult> {
  const parsed = presetSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const found = await db.transaction(async (tx) => {
    const [template] = await tx.select().from(workoutTemplates).where(eq(workoutTemplates.id, id));
    if (!template) return false;
    await tx.delete(workoutTemplateExercises).where(eq(workoutTemplateExercises.templateId, id));
    await insertPreset(tx, id, parsed.data);
    return true;
  });
  if (!found) return fail("Workout not found");
  refresh();
  return { ok: true, data: undefined };
}

async function insertPreset(tx: Tx, templateId: number, list: PresetExercise[]) {
  const exerciseId = await exerciseFinder(tx);
  const rows: (typeof workoutTemplateExercises.$inferInsert)[] = [];
  for (const [position, e] of list.entries()) {
    rows.push({
      templateId,
      exerciseId: await exerciseId(e.name, e.equipment),
      position,
      targetSets: e.sets,
      targetReps: e.reps,
      targetWeightKg: e.weightKg,
    });
  }
  await tx.insert(workoutTemplateExercises).values(rows);
}

/** Changes the weight of one exercise in a preset workout. */
export async function setPresetWeight(id: number, weightKg: number | null): Promise<ActionResult> {
  const parsed = weight.nullable().safeParse(weightKg);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  await db
    .update(workoutTemplateExercises)
    .set({ targetWeightKg: parsed.data })
    .where(eq(workoutTemplateExercises.id, id));
  refresh();
  return { ok: true, data: undefined };
}

/* ---------- Sessions ---------- */

const inputSchema = z.object({
  workout: z.union([
    z.object({ id: z.number().int() }),
    z.object({ name: z.string().trim().min(1, "Name the workout").max(80) }),
  ]),
  date: z.string().refine(isDateString, "Pick a date"),
  startTime: z.string().regex(TIME_RE, "Start time must be HH:MM").nullable(),
  durationMin: z.number().int().min(1).max(1440).nullable(),
  exercises: z
    .array(
      z.object({
        name: exerciseName,
        equipment: equipmentName,
        sets: z
          .array(z.object({ weightKg: weight, reps }))
          .min(1, "Every exercise needs a set"),
      }),
    )
    .min(1, "Add an exercise"),
});

/**
 * Saves a workout and ticks off that day's gym block.
 * When the same workout is already saved for that day, nothing changes unless `replace` is set,
 * and `sessionId` is null.
 */
export async function saveWorkout(
  raw: WorkoutInput,
  replace: boolean,
): Promise<ActionResult<{ sessionId: number | null; tickedBlock: boolean }>> {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const input = parsed.data;

  const result = await db.transaction(async (tx) => {
    const templates = await tx.select().from(workoutTemplates);
    const { workout } = input;
    let template = "id" in workout ? templates.find((t) => t.id === workout.id) : findByName(templates, workout.name);
    if (!template) {
      if ("id" in workout) return null;
      const [{ last }] = await tx.select({ last: max(workoutTemplates.sortOrder) }).from(workoutTemplates);
      // A new workout only joins the rotation when you say so.
      [template] = await tx
        .insert(workoutTemplates)
        .values({ name: workout.name, sortOrder: (last ?? -1) + 1, inRotation: false })
        .returning();
      await insertPreset(
        tx,
        template.id,
        input.exercises.map(({ name, equipment, sets }) => ({ name, equipment, sets: sets.length, ...sets[0] })),
      );
    }

    const existing = await tx
      .select({ id: workoutSessions.id, blockId: workoutSessions.blockId })
      .from(workoutSessions)
      .where(and(eq(workoutSessions.date, input.date), eq(workoutSessions.templateId, template.id)))
      .orderBy(asc(workoutSessions.id));
    if (existing.length > 0) {
      if (!replace) return { sessionId: null, tickedBlock: false };
      await tx
        .delete(workoutSessions)
        .where(and(eq(workoutSessions.date, input.date), eq(workoutSessions.templateId, template.id)));
    }

    // A replaced workout keeps its block. Otherwise it takes the day's first open gym block.
    let blockId = existing.find((s) => s.blockId !== null)?.blockId ?? null;
    let tickedBlock = false;
    if (blockId === null) {
      const [block] = await tx
        .select({ id: blocks.id })
        .from(blocks)
        .where(and(eq(blocks.date, input.date), eq(blocks.kind, "gym"), eq(blocks.done, false)))
        .orderBy(asc(blocks.position))
        .limit(1);
      if (block) {
        await tx.update(blocks).set({ done: true }).where(eq(blocks.id, block.id));
        blockId = block.id;
        tickedBlock = true;
      }
    }

    const startedAt = input.startTime ? localToInstant(input.date, input.startTime) : null;
    const [session] = await tx
      .insert(workoutSessions)
      .values({
        date: input.date,
        templateId: template.id,
        blockId,
        startedAt,
        finishedAt:
          startedAt && input.durationMin ? new Date(startedAt.getTime() + input.durationMin * 60_000) : null,
      })
      .returning();

    const findExercise = await exerciseFinder(tx);
    const setCount = new Map<number, number>();
    const rows: (typeof workoutSets.$inferInsert)[] = [];
    for (const { name, equipment, sets } of input.exercises) {
      const exerciseId = await findExercise(name, equipment);
      for (const set of sets) {
        const setNumber = (setCount.get(exerciseId) ?? 0) + 1;
        setCount.set(exerciseId, setNumber);
        rows.push({ sessionId: session.id, exerciseId, setNumber, ...set });
      }
    }
    await tx.insert(workoutSets).values(rows);
    return { sessionId: session.id, tickedBlock };
  });

  if (!result) return fail("Workout not found");
  if (result.sessionId !== null) refresh();
  return { ok: true, data: result };
}

/** Deletes a workout and unticks the gym block it ticked off. */
export async function deleteSession(id: number): Promise<ActionResult> {
  await db.transaction(async (tx) => {
    const [session] = await tx.delete(workoutSessions).where(eq(workoutSessions.id, id)).returning();
    if (session?.blockId) await tx.update(blocks).set({ done: false }).where(eq(blocks.id, session.blockId));
  });
  refresh();
  return { ok: true, data: undefined };
}

export async function setInRotation(id: number, inRotation: boolean): Promise<ActionResult> {
  await db.update(workoutTemplates).set({ inRotation }).where(eq(workoutTemplates.id, id));
  refresh();
  return { ok: true, data: undefined };
}

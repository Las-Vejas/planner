"use server";

import { and, asc, eq, gte, inArray, lte, max, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { blocks, days, exams, subjects, type ActivityKind, type Block, type DayType } from "@/db/schema";
import { ACTIVITY_KINDS, DAY_TYPES } from "@/lib/activities";
import { addMinutesToTime, dateRange, diffDays, isDateString, TIME_RE, todayLocal, toMinutes } from "@/lib/dates";
import { defaultDayType, generatePlan as buildPlan } from "@/lib/plan-generator";
import { getFirstExamDate, getTemplates } from "./queries";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });
const fail = (error: string): ActionResult<never> => ({ ok: false, error });

function refresh() {
  revalidatePath("/", "layout");
}

/* ---------- Validation ---------- */

export type BlockInput = {
  startTime: string;
  kind: ActivityKind;
  subjectId: number | null;
  durationMin: number;
  note: string | null;
  done: boolean;
};

function validateBlock(input: BlockInput): string | null {
  if (!TIME_RE.test(input.startTime)) return "Start time must be HH:MM";
  if (!ACTIVITY_KINDS.includes(input.kind)) return "Unknown activity";
  if (input.kind === "subject" && !Number.isInteger(input.subjectId)) return "Pick a subject";
  if (!Number.isInteger(input.durationMin) || input.durationMin < 5 || input.durationMin > 720) {
    return "Duration must be between 5 and 720 minutes";
  }
  return null;
}

function cleanBlock(input: BlockInput) {
  return {
    startTime: input.startTime,
    kind: input.kind,
    subjectId: input.kind === "subject" ? input.subjectId : null,
    durationMin: input.durationMin,
    note: input.note?.trim() ? input.note.trim() : null,
    done: Boolean(input.done),
  };
}

/* ---------- Helpers ---------- */

async function ensureDay(tx: Tx, date: string) {
  const firstExam = await getFirstExamDate(todayLocal());
  await tx
    .insert(days)
    .values({ date, type: defaultDayType(date, firstExam) })
    .onConflictDoNothing();
}

/** Keeps a day's blocks in chronological order with positions 0..n-1. */
async function resequence(tx: Tx, date: string) {
  const rows = await tx
    .select({ id: blocks.id })
    .from(blocks)
    .where(eq(blocks.date, date))
    .orderBy(asc(blocks.startTime), asc(blocks.position), asc(blocks.id));
  for (const [position, row] of rows.entries()) {
    await tx.update(blocks).set({ position }).where(eq(blocks.id, row.id));
  }
}

/* ---------- Block CRUD ---------- */

export async function addBlock(date: string, input: BlockInput): Promise<ActionResult> {
  if (!isDateString(date)) return fail("Invalid date");
  const error = validateBlock(input);
  if (error) return fail(error);

  await db.transaction(async (tx) => {
    await ensureDay(tx, date);
    const [{ last }] = await tx
      .select({ last: max(blocks.position) })
      .from(blocks)
      .where(eq(blocks.date, date));
    await tx.insert(blocks).values({ date, position: (last ?? -1) + 1, ...cleanBlock(input) });
    await resequence(tx, date);
  });
  refresh();
  return ok(undefined);
}

export async function updateBlock(id: number, input: BlockInput): Promise<ActionResult> {
  const error = validateBlock(input);
  if (error) return fail(error);

  const found = await db.transaction(async (tx) => {
    const [row] = await tx.update(blocks).set(cleanBlock(input)).where(eq(blocks.id, id)).returning();
    if (row) await resequence(tx, row.date);
    return Boolean(row);
  });
  if (!found) return fail("Block not found");
  refresh();
  return ok(undefined);
}

export async function setBlockDone(id: number, done: boolean): Promise<ActionResult> {
  await db.update(blocks).set({ done }).where(eq(blocks.id, id));
  refresh();
  return ok(undefined);
}

export async function deleteBlock(id: number): Promise<ActionResult> {
  await db.delete(blocks).where(eq(blocks.id, id));
  refresh();
  return ok(undefined);
}

/** Swaps a block with its neighbour, keeping the day in time order. */
export async function moveBlock(id: number, direction: "up" | "down"): Promise<ActionResult> {
  await db.transaction(async (tx) => {
    const [block] = await tx.select().from(blocks).where(eq(blocks.id, id));
    if (!block) return;
    const siblings = await tx
      .select()
      .from(blocks)
      .where(eq(blocks.date, block.date))
      .orderBy(asc(blocks.position), asc(blocks.id));
    const index = siblings.findIndex((b) => b.id === id);
    const other = siblings[direction === "up" ? index - 1 : index + 1];
    if (!other) return;

    // The pair keeps its time span and the gap between the two blocks.
    const [first, second] = direction === "up" ? [other, block] : [block, other];
    const gap = Math.max(0, toMinutes(second.startTime) - toMinutes(first.startTime) - first.durationMin);
    const newSecondStart = addMinutesToTime(first.startTime, second.durationMin + gap);

    await tx
      .update(blocks)
      .set({ position: first.position, startTime: first.startTime })
      .where(eq(blocks.id, second.id));
    await tx
      .update(blocks)
      .set({ position: second.position, startTime: newSecondStart })
      .where(eq(blocks.id, first.id));
  });
  refresh();
  return ok(undefined);
}

export async function setDayType(date: string, type: DayType): Promise<ActionResult> {
  if (!isDateString(date) || !DAY_TYPES.includes(type)) return fail("Invalid day");
  await db
    .insert(days)
    .values({ date, type })
    .onConflictDoUpdate({ target: days.date, set: { type } });
  refresh();
  return ok(undefined);
}

/* ---------- Undo ---------- */

export type DaySnapshot = { type: DayType | null; blocks: Block[] };

/** Restores a day exactly as it was (same block ids, so links from logs survive). */
export async function restoreDay(date: string, snapshot: DaySnapshot): Promise<ActionResult> {
  if (!isDateString(date)) return fail("Invalid date");
  if (snapshot.blocks.some((b) => b.date !== date)) return fail("Snapshot does not match day");

  await db.transaction(async (tx) => {
    if (snapshot.type === null) {
      await tx.delete(days).where(eq(days.date, date));
      return;
    }
    await tx
      .insert(days)
      .values({ date, type: snapshot.type })
      .onConflictDoUpdate({ target: days.date, set: { type: snapshot.type } });

    const keepIds = snapshot.blocks.map((b) => b.id);
    await tx
      .delete(blocks)
      .where(keepIds.length ? and(eq(blocks.date, date), notInArray(blocks.id, keepIds)) : eq(blocks.date, date));

    for (const b of snapshot.blocks) {
      const values = {
        date,
        position: b.position,
        startTime: b.startTime,
        kind: b.kind,
        subjectId: b.subjectId,
        topicId: b.topicId,
        workoutTemplateId: b.workoutTemplateId,
        durationMin: b.durationMin,
        done: b.done,
        note: b.note,
      };
      await tx
        .insert(blocks)
        .values({ id: b.id, ...values })
        .onConflictDoUpdate({ target: blocks.id, set: values });
    }
  });
  refresh();
  return ok(undefined);
}

/* ---------- Plan generator ---------- */

const MAX_RANGE_DAYS = 92;

export type PlanPreviewDay = {
  date: string;
  type: DayType;
  existingType: DayType | null;
  blockCount: number;
};

export async function previewPlan(from: string, to: string): Promise<ActionResult<PlanPreviewDay[]>> {
  if (!isDateString(from) || !isDateString(to) || from > to) return fail("Pick a valid date range");
  if (diffDays(from, to) >= MAX_RANGE_DAYS) return fail(`Pick at most ${MAX_RANGE_DAYS} days`);

  const firstExam = await getFirstExamDate(todayLocal() < from ? todayLocal() : from);
  const [dayRows, counts] = await Promise.all([
    db.select().from(days).where(and(gte(days.date, from), lte(days.date, to))),
    db
      .select({ date: blocks.date, count: sql<number>`count(*)::int` })
      .from(blocks)
      .where(and(gte(blocks.date, from), lte(blocks.date, to)))
      .groupBy(blocks.date),
  ]);
  const typeByDate = new Map(dayRows.map((d) => [d.date, d.type]));
  const countByDate = new Map(counts.map((c) => [c.date, c.count]));

  return ok(
    dateRange(from, to).map((date) => {
      const existingType = typeByDate.get(date) ?? null;
      const blockCount = countByDate.get(date) ?? 0;
      return {
        date,
        // Days that are already planned keep their type; new ones get the default.
        type: blockCount > 0 && existingType ? existingType : defaultDayType(date, firstExam),
        existingType,
        blockCount,
      };
    }),
  );
}

export async function generatePlan(input: {
  days: { date: string; type: DayType }[];
  overwrite: boolean;
}): Promise<ActionResult<{ generated: number; skipped: number }>> {
  if (input.days.length === 0 || input.days.length > MAX_RANGE_DAYS) return fail("Pick a valid date range");
  if (input.days.some((d) => !isDateString(d.date) || !DAY_TYPES.includes(d.type))) {
    return fail("Invalid day in plan");
  }

  const dates = input.days.map((d) => d.date);
  const from = dates.reduce((a, b) => (a < b ? a : b));
  const to = dates.reduce((a, b) => (a > b ? a : b));

  const [templates, subjectRows, examRows] = await Promise.all([
    getTemplates(),
    db.select().from(subjects),
    db.select({ subjectId: exams.subjectId, last: max(exams.date) }).from(exams).groupBy(exams.subjectId),
  ]);
  const lastExam = new Map(examRows.map((e) => [e.subjectId, e.last]));

  const result = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ date: blocks.date, subjectId: blocks.subjectId, kind: blocks.kind, durationMin: blocks.durationMin })
      .from(blocks)
      .where(and(gte(blocks.date, from), lte(blocks.date, to)));
    const datesWithBlocks = new Set(existing.map((b) => b.date));

    const target = input.days.filter((d) => input.overwrite || !datesWithBlocks.has(d.date));
    const targetDates = new Set(target.map((d) => d.date));

    // Subject time on days we keep counts towards the balance.
    const plannedMinutes = new Map<number, number>();
    for (const b of existing) {
      if (targetDates.has(b.date) || b.kind !== "subject" || b.subjectId == null) continue;
      plannedMinutes.set(b.subjectId, (plannedMinutes.get(b.subjectId) ?? 0) + b.durationMin);
    }

    const plan = buildPlan({
      days: target,
      templates,
      subjects: subjectRows.map((s) => ({
        id: s.id,
        sortOrder: s.sortOrder,
        lastExamDate: lastExam.get(s.id) ?? null,
      })),
      plannedMinutes,
    });

    if (target.length > 0) {
      for (const d of target) {
        await tx
          .insert(days)
          .values({ date: d.date, type: d.type })
          .onConflictDoUpdate({ target: days.date, set: { type: d.type } });
      }
      await tx.delete(blocks).where(inArray(blocks.date, [...targetDates]));
      const rows = [...plan.entries()].flatMap(([date, list]) =>
        list.map((b, position) => ({ date, position, ...b })),
      );
      if (rows.length > 0) await tx.insert(blocks).values(rows);
    }
    return { generated: target.length, skipped: input.days.length - target.length };
  });

  refresh();
  return ok(result);
}

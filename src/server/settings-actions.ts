"use server";

import { eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { exams, subjects, templateBlocks, type DayType } from "@/db/schema";
import { ACTIVITY_KINDS, DAY_TYPES } from "@/lib/activities";
import { isDateString, TIME_RE } from "@/lib/dates";
import type { TemplateBlockInput } from "@/lib/plan-generator";
import type { ActionResult } from "./planner-actions";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function done(): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/* ---------- Subjects ---------- */

export async function addSubject(name: string, color: string): Promise<ActionResult> {
  if (!name.trim()) return { ok: false, error: "Name is required" };
  if (!HEX_RE.test(color)) return { ok: false, error: "Invalid colour" };
  const [{ last }] = await db.select({ last: max(subjects.sortOrder) }).from(subjects);
  await db.insert(subjects).values({ name: name.trim(), color, sortOrder: (last ?? -1) + 1 });
  return done();
}

export async function updateSubject(id: number, name: string, color: string): Promise<ActionResult> {
  if (!name.trim()) return { ok: false, error: "Name is required" };
  if (!HEX_RE.test(color)) return { ok: false, error: "Invalid colour" };
  await db.update(subjects).set({ name: name.trim(), color }).where(eq(subjects.id, id));
  return done();
}

export async function deleteSubject(id: number): Promise<ActionResult> {
  await db.delete(subjects).where(eq(subjects.id, id));
  return done();
}

/* ---------- Exams ---------- */

export async function addExam(subjectId: number, date: string, label: string): Promise<ActionResult> {
  if (!isDateString(date)) return { ok: false, error: "Pick a date" };
  await db.insert(exams).values({ subjectId, date, label: label.trim() || null });
  return done();
}

export async function deleteExam(id: number): Promise<ActionResult> {
  await db.delete(exams).where(eq(exams.id, id));
  return done();
}

/* ---------- Plan templates ---------- */

function validateTemplateBlock(b: TemplateBlockInput): string | null {
  if (!TIME_RE.test(b.startTime)) return "Start times must be HH:MM";
  if (!ACTIVITY_KINDS.includes(b.kind)) return "Unknown activity";
  if (b.kind === "subject" && b.subjectSlot !== 1 && b.subjectSlot !== 2) return "Pick subject 1 or 2";
  if (!Number.isInteger(b.durationMin) || b.durationMin < 5 || b.durationMin > 720) {
    return "Durations must be between 5 and 720 minutes";
  }
  if (b.weekdays && b.weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) return "Invalid weekday";
  return null;
}

export async function saveTemplate(dayType: DayType, list: TemplateBlockInput[]): Promise<ActionResult> {
  if (!DAY_TYPES.includes(dayType)) return { ok: false, error: "Invalid day type" };
  for (const b of list) {
    const error = validateTemplateBlock(b);
    if (error) return { ok: false, error };
  }
  const sorted = [...list].sort((a, b) => a.startTime.localeCompare(b.startTime));

  await db.transaction(async (tx) => {
    await tx.delete(templateBlocks).where(eq(templateBlocks.dayType, dayType));
    if (sorted.length === 0) return;
    await tx.insert(templateBlocks).values(
      sorted.map((b, position) => ({
        dayType,
        position,
        startTime: b.startTime,
        kind: b.kind,
        subjectSlot: b.kind === "subject" ? b.subjectSlot : null,
        durationMin: b.durationMin,
        weekdays: b.weekdays && b.weekdays.length > 0 && b.weekdays.length < 7 ? b.weekdays : null,
      })),
    );
  });
  return done();
}

"use server";

import { and, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { habitLogs, habits, type ActivityKind } from "@/db/schema";
import { isDateString, todayLocal } from "@/lib/dates";
import { HABIT_KINDS } from "@/lib/habits";
import type { ActionResult } from "./planner-actions";

export type HabitInput = { name: string; kind: ActivityKind | null; weekdays: number[] | null };

function done(): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

function validateHabit(input: HabitInput): string | null {
  if (!input.name.trim()) return "Name is required";
  if (input.kind !== null && !HABIT_KINDS.includes(input.kind)) return "Unknown activity";
  if (input.weekdays?.length === 0) return "Pick at least one day";
  if (input.weekdays?.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) return "Invalid weekday";
  return null;
}

function cleanHabit(input: HabitInput) {
  const weekdays = [...new Set(input.weekdays)].sort();
  return {
    name: input.name.trim(),
    kind: input.kind,
    weekdays: weekdays.length > 0 && weekdays.length < 7 ? weekdays : null,
  };
}

export async function addHabit(name: string): Promise<ActionResult> {
  const input: HabitInput = { name, kind: null, weekdays: null };
  const error = validateHabit(input);
  if (error) return { ok: false, error };
  const [{ last }] = await db.select({ last: max(habits.sortOrder) }).from(habits);
  await db.insert(habits).values({ ...cleanHabit(input), sortOrder: (last ?? -1) + 1 });
  return done();
}

export async function updateHabit(id: number, input: HabitInput): Promise<ActionResult> {
  const error = validateHabit(input);
  if (error) return { ok: false, error };
  await db.update(habits).set(cleanHabit(input)).where(eq(habits.id, id));
  return done();
}

export async function deleteHabit(id: number): Promise<ActionResult> {
  await db.delete(habits).where(eq(habits.id, id));
  return done();
}

/** Ticks a habit by hand for today or an earlier day. */
export async function setHabitDone(id: number, date: string, isDone: boolean): Promise<ActionResult> {
  if (!isDateString(date) || date > todayLocal()) return { ok: false, error: "Invalid date" };
  if (isDone) {
    const [habit] = await db.select({ id: habits.id }).from(habits).where(eq(habits.id, id));
    if (!habit) return { ok: false, error: "Habit not found" };
    await db.insert(habitLogs).values({ habitId: id, date }).onConflictDoNothing();
  } else {
    await db.delete(habitLogs).where(and(eq(habitLogs.habitId, id), eq(habitLogs.date, date)));
  }
  return done();
}

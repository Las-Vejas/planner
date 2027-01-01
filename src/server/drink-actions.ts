"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { drinkKindEnum, drinks, type DrinkKind } from "@/db/schema";
import { isDateString, TIME_RE, timeLocal, todayLocal } from "@/lib/dates";
import type { DrinkInput } from "@/lib/drinks";
import type { ActionResult } from "./planner-actions";

const drinkInput = z.object({
  kind: z.enum(drinkKindEnum.enumValues, "Unknown drink"),
  date: z
    .string()
    .refine(isDateString, "Pick a date")
    .refine((date) => date <= todayLocal(), "The date can’t be after today"),
  time: z.string().regex(TIME_RE, "Time must be HH:MM"),
});

function done<T>(data: T): ActionResult<T> {
  revalidatePath("/", "layout");
  return { ok: true, data };
}

async function insert(input: DrinkInput): Promise<ActionResult<number>> {
  const parsed = drinkInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const [row] = await db.insert(drinks).values(parsed.data).returning({ id: drinks.id });
  return done(row.id);
}

/** Logs a can drunk now. Gives back its id, so it can be undone. */
export async function logDrink(kind: DrinkKind): Promise<ActionResult<number>> {
  const now = new Date();
  return insert({ kind, date: todayLocal(now), time: timeLocal(now) });
}

/** Puts a deleted can back. */
export async function restoreDrink(input: DrinkInput): Promise<ActionResult<number>> {
  return insert(input);
}

export async function updateDrink(id: number, input: DrinkInput): Promise<ActionResult> {
  const parsed = drinkInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  await db.update(drinks).set(parsed.data).where(eq(drinks.id, id));
  return done(undefined);
}

export async function deleteDrink(id: number): Promise<ActionResult> {
  await db.delete(drinks).where(eq(drinks.id, id));
  return done(undefined);
}

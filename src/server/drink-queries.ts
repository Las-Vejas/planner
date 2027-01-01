import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { drinks } from "@/db/schema";
import { countByKind } from "@/lib/drinks";

/** Every can, newest first. */
export async function getDrinks() {
  return db.select().from(drinks).orderBy(desc(drinks.date), desc(drinks.time), desc(drinks.id));
}

/** How many of each on one day. */
export async function countDrinks(date: string) {
  return countByKind(await db.select({ kind: drinks.kind }).from(drinks).where(eq(drinks.date, date)));
}

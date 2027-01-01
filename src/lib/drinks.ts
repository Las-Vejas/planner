import type { Drink, DrinkKind } from "@/db/schema";
import { diffDays } from "./dates";

export const DRINKS: { kind: DrinkKind; label: string }[] = [
  { kind: "monster", label: "Monster" },
  { kind: "red_bull", label: "Red Bull" },
];

export type DrinkCounts = Record<DrinkKind, number>;
export type DrinkInput = Omit<Drink, "id">;

export const drinkLabel = (kind: DrinkKind) => (kind === "monster" ? "Monster" : "Red Bull");
export const cansText = (n: number) => `${n} ${n === 1 ? "can" : "cans"}`;

export function countByKind(drinks: Pick<Drink, "kind">[]): DrinkCounts {
  const counts: DrinkCounts = { monster: 0, red_bull: 0 };
  for (const d of drinks) counts[d.kind]++;
  return counts;
}

/**
 * Cans a week in a year. Counts from 1 January, or from the first can ever logged if that is later,
 * up to today or the end of the year. The first week counts as a whole one.
 */
export function weeklyAverage(cans: number, year: string, firstEver: string, today: string): number {
  const from = firstEver > `${year}-01-01` ? firstEver : `${year}-01-01`;
  const to = today < `${year}-12-31` ? today : `${year}-12-31`;
  return cans / Math.max(1, (diffDays(from, to) + 1) / 7);
}

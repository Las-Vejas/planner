import type { ActivityKind } from "@/db/schema";
import { ACTIVITIES, OTHER_KINDS } from "./activities";
import { ALL_DAYS, dateRange, isoWeekday } from "./dates";

/** Activities a habit can be linked to. */
export const HABIT_KINDS: ActivityKind[] = ["subject", ...OTHER_KINDS.filter((k) => k !== "break")];

export const habitKindLabel = (kind: ActivityKind) => (kind === "subject" ? "Any subject" : ACTIVITIES[kind].label);

export const habitDays = (h: { weekdays: number[] | null }) => (h.weekdays?.length ? h.weekdays : ALL_DAYS);

/** Whether missing this date breaks the streak. Rest days only excuse habits linked to the plan. */
export function isDue(
  habit: { kind: ActivityKind | null; weekdays: number[] | null },
  date: string,
  isRest: (date: string) => boolean,
): boolean {
  return habitDays(habit).includes(isoWeekday(date)) && !(habit.kind && isRest(date));
}

/**
 * Times in a row it was done, now and at best. Days it isn't due can add to a streak but never break it,
 * and today can't break it yet.
 */
export function streaks(done: ReadonlySet<string>, today: string, due: (date: string) => boolean) {
  const first = [...done].sort()[0];
  let current = 0;
  let best = 0;
  if (!first) return { current, best };
  for (const date of dateRange(first, today)) {
    if (done.has(date)) best = Math.max(best, ++current);
    else if (date !== today && due(date)) current = 0;
  }
  return { current, best };
}

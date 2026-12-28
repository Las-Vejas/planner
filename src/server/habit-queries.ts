import "server-only";
import { and, asc, eq, isNotNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { blocks, days, habitLogs, habits, workoutSessions } from "@/db/schema";
import { addDays, dateRange } from "@/lib/dates";
import { isDue, streaks } from "@/lib/habits";
import { defaultDayType } from "@/lib/plan-generator";

export async function getHabits() {
  return db.select().from(habits).orderBy(asc(habits.sortOrder), asc(habits.id));
}

/** Every habit with its streak and the last 7 days, the ones due today first. */
export async function getHabitsForDay(today: string) {
  const [rows, logs, doneBlocks, workouts, dayRows] = await Promise.all([
    getHabits(),
    db.select().from(habitLogs).where(lte(habitLogs.date, today)),
    // Only the kinds some habit is linked to.
    db
      .selectDistinct({ date: blocks.date, kind: blocks.kind })
      .from(blocks)
      .innerJoin(habits, and(isNotNull(habits.kind), eq(habits.kind, blocks.kind)))
      .where(and(eq(blocks.done, true), lte(blocks.date, today))),
    db.selectDistinct({ date: workoutSessions.date }).from(workoutSessions).where(lte(workoutSessions.date, today)),
    db.select().from(days).where(lte(days.date, today)),
  ]);

  const dayTypes = new Map(dayRows.map((d) => [d.date, d.type]));
  // The first exam only decides between Study and Light, so it doesn't matter here.
  const isRest = (date: string) => (dayTypes.get(date) ?? defaultDayType(date, null)) === "rest";

  const list = rows.map((habit) => {
    /** Done according to the plan, or a logged workout that had no block. */
    const auto = new Set(doneBlocks.filter((b) => b.kind === habit.kind).map((b) => b.date));
    if (habit.kind === "gym") for (const w of workouts) auto.add(w.date);
    const done = new Set([...auto, ...logs.filter((l) => l.habitId === habit.id).map((l) => l.date)]);
    const due = (date: string) => isDue(habit, date, isRest);
    return {
      id: habit.id,
      name: habit.name,
      kind: habit.kind,
      weekdays: habit.weekdays,
      due: due(today),
      ...streaks(done, today, due),
      /** Oldest first, today last. */
      week: dateRange(addDays(today, -6), today).map((date) => ({
        date,
        done: done.has(date),
        auto: auto.has(date),
      })),
    };
  });
  return [...list.filter((h) => h.due), ...list.filter((h) => !h.due)];
}

export type HabitDay = Awaited<ReturnType<typeof getHabitsForDay>>[number];

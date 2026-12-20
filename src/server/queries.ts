import "server-only";
import { and, asc, eq, gte, lte, min } from "drizzle-orm";
import { db } from "@/db";
import { blocks, days, exams, subjects, templateBlocks, type DayType } from "@/db/schema";
import { defaultDayType, type TemplateBlockInput } from "@/lib/plan-generator";

export async function getSubjects() {
  return db.select().from(subjects).orderBy(asc(subjects.sortOrder), asc(subjects.id));
}

export async function getSubjectsWithExams() {
  const [subjectRows, examRows] = await Promise.all([
    getSubjects(),
    db.select().from(exams).orderBy(asc(exams.date)),
  ]);
  return subjectRows.map((s) => ({ ...s, exams: examRows.filter((e) => e.subjectId === s.id) }));
}

/** Earliest exam on or after `fromDate`. */
export async function getFirstExamDate(fromDate: string): Promise<string | null> {
  const [row] = await db
    .select({ date: min(exams.date) })
    .from(exams)
    .where(gte(exams.date, fromDate));
  return row?.date ?? null;
}

export async function getDay(date: string) {
  const [dayRow] = await db.select().from(days).where(eq(days.date, date));
  const blockRows = await db
    .select()
    .from(blocks)
    .where(eq(blocks.date, date))
    .orderBy(asc(blocks.position), asc(blocks.id));
  return { type: dayRow?.type ?? null, blocks: blockRows };
}

export async function getDayTypesInRange(from: string, to: string) {
  const rows = await db
    .select({ date: days.date, type: days.type })
    .from(days)
    .where(and(gte(days.date, from), lte(days.date, to)));
  return Object.fromEntries(rows.map((r) => [r.date, r.type])) as Record<string, DayType>;
}

export async function getTemplates(): Promise<Record<DayType, TemplateBlockInput[]>> {
  const rows = await db
    .select()
    .from(templateBlocks)
    .orderBy(asc(templateBlocks.position), asc(templateBlocks.id));
  const out: Record<DayType, TemplateBlockInput[]> = { study: [], light: [], rest: [] };
  for (const r of rows) {
    out[r.dayType].push({
      startTime: r.startTime,
      kind: r.kind,
      subjectSlot: r.subjectSlot,
      durationMin: r.durationMin,
      weekdays: r.weekdays,
    });
  }
  return out;
}

/** Everything the day view needs. Days without a row show their default type. */
export async function getDayViewData(date: string, today: string) {
  const [day, subjectRows, firstExam] = await Promise.all([
    getDay(date),
    getSubjects(),
    getFirstExamDate(today),
  ]);
  return {
    date,
    type: day.type ?? defaultDayType(date, firstExam),
    savedType: day.type,
    blocks: day.blocks,
    subjects: subjectRows.map(({ id, name, color }) => ({ id, name, color })),
  };
}

import type { ActivityKind, DayType } from "@/db/schema";
import { addDays, isoWeekday } from "./dates";

/** Fixed rest days (MM-DD). */
const HOLIDAYS = new Set(["12-24", "12-25", "12-26", "12-31", "01-01"]);

/**
 * Default day type for a date:
 * Dec 24/25/26/31 and Jan 1 are Rest; the 2 days before the first exam are Light; else Study.
 */
export function defaultDayType(date: string, firstExamDate: string | null): DayType {
  if (HOLIDAYS.has(date.slice(5))) return "rest";
  if (firstExamDate && (date === addDays(firstExamDate, -1) || date === addDays(firstExamDate, -2))) {
    return "light";
  }
  return "study";
}

export type TemplateBlockInput = {
  startTime: string;
  kind: ActivityKind;
  subjectSlot: number | null;
  durationMin: number;
  weekdays: number[] | null;
};

export type PlanSubject = {
  id: number;
  sortOrder: number;
  /** Last exam date for this subject; after it the subject is no longer scheduled. */
  lastExamDate: string | null;
};

export type GeneratedBlock = {
  startTime: string;
  kind: ActivityKind;
  subjectId: number | null;
  durationMin: number;
};

export type GenerateInput = {
  days: { date: string; type: DayType }[];
  templates: Record<DayType, TemplateBlockInput[]>;
  subjects: PlanSubject[];
  /** Subject minutes already planned (e.g. kept days), used to keep the balance. */
  plannedMinutes?: Map<number, number>;
};

/**
 * Fills each day from its type's template. Subject slots are given to the subjects with the
 * fewest planned minutes so far (ties: least recently scheduled, then subject order),
 * so every subject ends up with about equal time.
 */
export function generatePlan(input: GenerateInput): Map<string, GeneratedBlock[]> {
  const minutes = new Map<number, number>(input.subjects.map((s) => [s.id, 0]));
  for (const [id, m] of input.plannedMinutes ?? []) {
    if (minutes.has(id)) minutes.set(id, m);
  }
  const lastUsed = new Map<number, number>();
  const result = new Map<string, GeneratedBlock[]>();

  const days = [...input.days].sort((a, b) => a.date.localeCompare(b.date));
  days.forEach(({ date, type }, dayIndex) => {
    const weekday = isoWeekday(date);
    const template = input.templates[type]
      .filter((b) => !b.weekdays || b.weekdays.length === 0 || b.weekdays.includes(weekday))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    // Order slots so the longest one is filled first (gets the least-studied subject).
    const subjectBlocks = template
      .filter((b) => b.kind === "subject")
      .sort((a, b) => b.durationMin - a.durationMin);

    const eligible = input.subjects.filter((s) => !s.lastExamDate || s.lastExamDate >= date);
    const assigned = new Map<TemplateBlockInput, number | null>();
    const usedToday = new Set<number>();

    for (const block of subjectBlocks) {
      const pool = eligible.filter((s) => !usedToday.has(s.id));
      const candidates = pool.length > 0 ? pool : eligible;
      const pick = [...candidates].sort(
        (a, b) =>
          (minutes.get(a.id) ?? 0) - (minutes.get(b.id) ?? 0) ||
          (lastUsed.get(a.id) ?? -1) - (lastUsed.get(b.id) ?? -1) ||
          a.sortOrder - b.sortOrder,
      )[0];
      if (!pick) {
        assigned.set(block, null);
        continue;
      }
      assigned.set(block, pick.id);
      usedToday.add(pick.id);
      minutes.set(pick.id, (minutes.get(pick.id) ?? 0) + block.durationMin);
      lastUsed.set(pick.id, dayIndex);
    }

    const blocks: GeneratedBlock[] = [];
    for (const b of template) {
      if (b.kind === "subject") {
        const subjectId = assigned.get(b);
        if (subjectId == null) continue; // no subject left to study
        blocks.push({ startTime: b.startTime, kind: b.kind, subjectId, durationMin: b.durationMin });
      } else {
        blocks.push({ startTime: b.startTime, kind: b.kind, subjectId: null, durationMin: b.durationMin });
      }
    }
    result.set(date, blocks);
  });

  return result;
}

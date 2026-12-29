import { describe, expect, it } from "vitest";
import { seedTemplates } from "@/db/seed-data";
import { dateRange } from "@/lib/dates";
import { defaultDayType, generatePlan, type GenerateInput, type TemplateBlockInput } from "@/lib/plan-generator";

const templates = Object.fromEntries(
  Object.entries(seedTemplates).map(([type, list]) => [
    type,
    list.map((b) => ({ ...b, subjectSlot: b.subjectSlot ?? null, weekdays: b.weekdays ?? null })),
  ]),
) as Record<"study" | "light" | "rest", TemplateBlockInput[]>;
const subjects = [1, 2, 3, 4].map((id) => ({ id, sortOrder: id, lastExamDate: null as string | null }));
const studyDays = (from: string, to: string) => dateRange(from, to).map((date) => ({ date, type: "study" as const }));

function minutesPerSubject(input: GenerateInput) {
  const total = new Map(input.subjects.map((s) => [s.id, 0]));
  for (const b of [...generatePlan(input).values()].flat()) {
    if (b.subjectId !== null) total.set(b.subjectId, total.get(b.subjectId)! + b.durationMin);
  }
  return total;
}

describe("the kind of day", () => {
  it("rests on holidays, even right before an exam", () => {
    for (const day of ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-31", "2027-01-01"]) {
      expect(defaultDayType(day, "2027-01-02")).toBe("rest");
    }
  });

  it("is light for the two days before the first exam only", () => {
    expect(["2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11"].map((d) => defaultDayType(d, "2027-01-11"))).toEqual([
      "study",
      "light",
      "light",
      "study",
    ]);
    expect(defaultDayType("2027-01-08", null)).toBe("study");
  });
});

describe("a generated plan", () => {
  it("shares study time about equally", () => {
    const minutes = [...minutesPerSubject({ days: studyDays("2027-02-01", "2027-02-28"), templates, subjects }).values()];
    expect(Math.min(...minutes)).toBeGreaterThan(0);
    expect(Math.max(...minutes) - Math.min(...minutes)).toBeLessThanOrEqual(120);
  });

  it("gives different subjects on the same day", () => {
    for (const blocks of generatePlan({ days: studyDays("2027-02-01", "2027-02-14"), templates, subjects }).values()) {
      const ids = blocks.filter((b) => b.kind === "subject").map((b) => b.subjectId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("catches up on subjects that have less time on the days that are kept", () => {
    const plan = generatePlan({
      days: studyDays("2027-02-01", "2027-02-01"),
      templates,
      subjects,
      plannedMinutes: new Map([[1, 600], [2, 600], [3, 0], [4, 300]]),
    });
    expect(plan.get("2027-02-01")!.filter((b) => b.kind === "subject").map((b) => b.subjectId)).toEqual([3, 4]);
  });

  it("stops a subject after its last exam, but not on the day itself", () => {
    const only = [{ id: 1, sortOrder: 0, lastExamDate: "2027-02-02" }];
    const plan = generatePlan({ days: studyDays("2027-02-01", "2027-02-03"), templates, subjects: only });
    const has = (date: string) => plan.get(date)!.some((b) => b.kind === "subject");
    expect([has("2027-02-01"), has("2027-02-02"), has("2027-02-03")]).toEqual([true, true, false]);
  });

  it("keeps blocks to their weekdays and in time order", () => {
    const plan = generatePlan({ days: studyDays("2027-02-01", "2027-02-02"), templates, subjects });
    const kinds = (date: string) => plan.get(date)!.map((b) => b.kind);
    expect(kinds("2027-02-01")).toContain("gym");
    expect(kinds("2027-02-01")).not.toContain("walk");
    expect(kinds("2027-02-02")).toContain("walk");
    for (const blocks of plan.values()) {
      const times = blocks.map((b) => b.startTime);
      expect(times).toEqual([...times].sort());
    }
  });
});

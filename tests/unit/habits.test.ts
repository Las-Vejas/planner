import { describe, expect, it } from "vitest";
import { isDue, streaks } from "@/lib/habits";

const never = () => false;
const always = () => true;

describe("streaks", () => {
  it("counts days in a row and remembers the best run", () => {
    const done = new Set(["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-05", "2027-01-06"]);
    expect(streaks(done, "2027-01-06", always)).toEqual({ current: 2, best: 3 });
  });

  it("isn't broken by today until the day is over", () => {
    const done = new Set(["2027-01-04", "2027-01-05"]);
    expect(streaks(done, "2027-01-06", always).current).toBe(2);
    expect(streaks(done, "2027-01-07", always).current).toBe(0);
  });

  it("isn't broken by days it wasn't due", () => {
    // Due on Mondays, done on two of them.
    const monday = (date: string) => isDue({ kind: null, weekdays: [1] }, date, never);
    expect(streaks(new Set(["2027-01-04", "2027-01-11"]), "2027-01-13", monday).current).toBe(2);
  });

  it("starts at nothing", () => {
    expect(streaks(new Set(), "2027-01-06", always)).toEqual({ current: 0, best: 0 });
  });
});

describe("when a habit is due", () => {
  it("is every day without weekdays", () => {
    expect(isDue({ kind: null, weekdays: null }, "2027-01-03", never)).toBe(true);
    expect(isDue({ kind: null, weekdays: [] }, "2027-01-03", never)).toBe(true);
  });

  it("lets rest days excuse only habits linked to the plan", () => {
    expect(isDue({ kind: "gym", weekdays: null }, "2027-01-01", always)).toBe(false);
    expect(isDue({ kind: null, weekdays: null }, "2027-01-01", always)).toBe(true);
  });
});

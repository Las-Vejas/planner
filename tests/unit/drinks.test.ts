import { describe, expect, it } from "vitest";
import { countByKind, weeklyAverage } from "@/lib/drinks";

describe("drinks", () => {
  it("counts each kind", () => {
    expect(countByKind([{ kind: "monster" }, { kind: "red_bull" }, { kind: "monster" }])).toEqual({ monster: 2, red_bull: 1 });
  });

  it("averages from 1 January up to today", () => {
    expect(weeklyAverage(4, "2027", "2026-12-31", "2027-01-14")).toBe(2);
  });

  it("starts at the first can when that is later, and counts the first week as a whole one", () => {
    expect(weeklyAverage(3, "2027", "2027-03-01", "2027-03-14")).toBe(1.5);
    expect(weeklyAverage(3, "2027", "2027-03-01", "2027-03-02")).toBe(3);
  });

  it("stops at the end of a past year", () => {
    expect(weeklyAverage(365, "2027", "2026-05-01", "2028-06-01")).toBeCloseTo(7);
  });
});

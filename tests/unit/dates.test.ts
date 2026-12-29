import { describe, expect, it } from "vitest";
import {
  addDays,
  addMinutesToTime,
  addMonths,
  dateRange,
  daysText,
  diffDays,
  formatDuration,
  formatMonthSpan,
  isDateString,
  isoWeekday,
  localToInstant,
  minutesLocal,
  startOfWeek,
  todayLocal,
} from "@/lib/dates";

describe("the date in Luxembourg", () => {
  it("moves to the next day at local midnight, not at midnight UTC", () => {
    expect(todayLocal(new Date("2027-01-10T22:59:00Z"))).toBe("2027-01-10");
    expect(todayLocal(new Date("2027-01-10T23:00:00Z"))).toBe("2027-01-11");
    // Summer time is two hours ahead of UTC.
    expect(todayLocal(new Date("2027-07-10T22:00:00Z"))).toBe("2027-07-11");
  });

  it("counts minutes since local midnight", () => {
    expect(minutesLocal(new Date("2027-01-10T23:00:00Z"))).toBe(0);
    expect(minutesLocal(new Date("2027-07-10T07:30:00Z"))).toBe(9 * 60 + 30);
  });

  it("turns a local time into the right moment in winter and summer", () => {
    expect(localToInstant("2027-01-10", "09:30").toISOString()).toBe("2027-01-10T08:30:00.000Z");
    expect(localToInstant("2027-07-10", "09:30").toISOString()).toBe("2027-07-10T07:30:00.000Z");
  });
});

describe("moving between dates", () => {
  it("crosses months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("doesn't lose or repeat a day when the clocks change", () => {
    expect(dateRange("2027-03-27", "2027-03-29")).toEqual(["2027-03-27", "2027-03-28", "2027-03-29"]);
    expect(diffDays("2027-10-30", "2027-11-01")).toBe(2);
  });

  it("goes to the first of the month, also from the 31st", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-01");
    expect(addMonths("2027-01-31", -1)).toBe("2026-12-01");
  });

  it("starts weeks on Monday", () => {
    expect(isoWeekday("2027-01-03")).toBe(7);
    expect(startOfWeek("2027-01-03")).toBe("2026-12-28");
    expect(startOfWeek("2027-01-04")).toBe("2027-01-04");
  });

  it("rejects dates that don't exist", () => {
    expect(isDateString("2027-02-28")).toBe(true);
    for (const bad of ["2027-02-30", "2027-13-01", "27-01-01", "", null, 5]) expect(isDateString(bad)).toBe(false);
  });
});

describe("wording", () => {
  it("wraps times past midnight", () => {
    expect(addMinutesToTime("23:30", 45)).toBe("00:15");
    expect(addMinutesToTime("00:10", -20)).toBe("23:50");
  });

  it("writes durations, month spans and weekdays", () => {
    expect([45, 60, 90].map(formatDuration)).toEqual(["45 min", "1 h", "1 h 30"]);
    expect(formatMonthSpan("2026-12-01", "2026-12-31")).toBe("December 2026");
    expect(formatMonthSpan("2026-12-28", "2027-01-03")).toBe("Dec 2026 – Jan 2027");
    expect(daysText([1, 2, 3, 4, 5, 6, 7])).toBe("every day");
    expect(daysText([1, 3])).toBe("Mon, Wed");
  });
});

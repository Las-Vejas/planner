import { describe, expect, it } from "vitest";
import type { Block } from "@/db/schema";
import { pickFeatured, splitDay, timerSeconds } from "@/lib/now";

const block = (id: number, startTime: string, durationMin: number, done = false): Block => ({
  id,
  date: "2027-01-11",
  position: id,
  startTime,
  kind: "piano",
  subjectId: null,
  topicId: null,
  workoutTemplateId: null,
  durationMin,
  done,
  note: null,
});
const at = (h: number, m = 0) => h * 60 + m;
const day = [block(1, "09:00", 60), block(2, "11:00", 60), block(3, "14:00", 30)];

describe("the block on the colour", () => {
  it("is the one on now, from its first minute until just before its end", () => {
    expect(pickFeatured(day, at(9))).toMatchObject({ block: { id: 1 }, state: "now" });
    expect(pickFeatured(day, at(9, 59))).toMatchObject({ block: { id: 1 }, state: "now" });
    expect(pickFeatured(day, at(10))).toMatchObject({ block: { id: 2 }, state: "next" });
  });

  it("skips blocks that are done, and is empty after the last one", () => {
    expect(pickFeatured([block(1, "09:00", 60, true), day[1]], at(9, 30))).toMatchObject({ block: { id: 2 } });
    expect(pickFeatured(day, at(15))).toBeNull();
    expect(pickFeatured([], at(9))).toBeNull();
  });
});

it("puts every other block under later or earlier, and none under both", () => {
  const { later, earlier } = splitDay([...day, block(4, "16:00", 30, true)], at(11, 30), 2);
  expect(later.map((b) => b.id)).toEqual([3]);
  expect(earlier.map((b) => b.id)).toEqual([1, 4]);
});

it("times what is left of a block that's on, or all of one that isn't", () => {
  const now = new Date("2027-01-11T08:45:20Z");
  expect(timerSeconds(day[0], now, at(9, 45))).toBe(15 * 60 - 20);
  expect(timerSeconds(day[1], now, at(9, 45))).toBe(60 * 60);
});

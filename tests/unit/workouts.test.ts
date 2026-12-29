import { describe, expect, it } from "vitest";
import { checkTotals, findByName, formatSets, nextInRotation, parseNumber, sameExercise } from "@/lib/workouts";

const workouts = [
  { id: 1, name: "Push", inRotation: true },
  { id: 2, name: "Pull", inRotation: true },
  { id: 3, name: "Legs", inRotation: true },
  { id: 4, name: "Swim", inRotation: false },
];

describe("the next workout", () => {
  it("follows the last one done and starts over after the last", () => {
    expect(nextInRotation(workouts, [1])?.name).toBe("Pull");
    expect(nextInRotation(workouts, [3, 2])?.name).toBe("Push");
    expect(nextInRotation(workouts, [])?.name).toBe("Push");
  });

  it("ignores workouts outside the rotation", () => {
    expect(nextInRotation(workouts, [4, null, 2])?.name).toBe("Legs");
    expect(nextInRotation([workouts[3]], [4])).toBeNull();
  });
});

it("tells the same exercise on other equipment apart", () => {
  expect(sameExercise({ name: "Row ", equipment: "cable" }, { name: "row", equipment: "Cable" })).toBe(true);
  expect(sameExercise({ name: "Row", equipment: "Cable" }, { name: "Row", equipment: null })).toBe(false);
  expect(findByName(workouts, " pull ")?.id).toBe(2);
  expect(findByName(workouts, "  ")).toBeUndefined();
});

it("reads a decimal comma", () => {
  expect(parseNumber("17,5")).toBe(17.5);
  expect(parseNumber(" ")).toBeNull();
  expect(parseNumber("abc")).toBeNaN();
});

it("writes sets without repeating the weight", () => {
  const sets = [
    { weightKg: 20, reps: 9 },
    { weightKg: 17.5, reps: 11 },
    { weightKg: 17.5, reps: 10 },
  ];
  expect(formatSets(sets)).toBe("20 kg × 9, 17.5 kg × 11, 10");
  expect(formatSets([{ weightKg: 0, reps: 8 }])).toBe("Bodyweight × 8");
});

it("notices when a set from the screenshot is missing", () => {
  const read = [{ sets: [{ weightKg: 40, reps: 12 }, { weightKg: 40, reps: 12 }] }];
  expect(checkTotals(read, { exercises: 1, sets: 2, reps: 24, weightKg: 960.6 })).toEqual([]);
  expect(checkTotals(read, { exercises: 1, sets: 3, reps: 36, weightKg: null })).toEqual(["2 of 3 sets", "24 of 36 reps"]);
});

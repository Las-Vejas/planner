import { describe, expect, it } from "vitest";
import { planPageMove } from "@/lib/books";

/** Newest first, as the server reads them. */
const logs = [
  { id: 2, pages: 20 },
  { id: 1, pages: 30 },
];

describe("moving to another page", () => {
  it("adds the new pages when you read on", () => {
    expect(planPageMove(10, logs, 75)).toEqual({ startPage: 10, add: 15, change: [] });
  });

  it("changes nothing on the same page", () => {
    expect(planPageMove(10, logs, 60)).toEqual({ startPage: 10, add: 0, change: [] });
  });

  it("takes pages off the latest days first when you go back", () => {
    expect(planPageMove(10, logs, 35)).toEqual({
      startPage: 10,
      add: 0,
      change: [
        { id: 2, pages: 0 },
        { id: 1, pages: 25 },
      ],
    });
  });

  it("moves the start when you go back past everything you logged", () => {
    expect(planPageMove(10, logs, 4)).toMatchObject({ startPage: 4, add: 0 });
  });
});

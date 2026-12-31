import { describe, expect, it } from "vitest";
import { cardsText, readCards, readExam, readTimer } from "@/lib/connections";

const now = new Date("2027-01-10T10:00:00Z");
const row = (title: string, startsAt: string, kind = "EXAM") => ({ title, kind, startsAt, subject: { name: "Physics" } });

describe("the next exam", () => {
  it("is the first one still ahead", () => {
    const rows = [
      row("Later", "2027-03-01T08:00:00Z"),
      row("Waiting for a result", "2027-01-10T08:00:00Z"),
      row("Practice", "2027-01-11T08:00:00Z", "PAST_PAPER"),
      row("Next", "2027-01-12T08:00:00Z", "SCHOOL_TEST"),
    ];
    expect(readExam(rows, now)).toEqual({ title: "Next", subject: "Physics", startsAt: "2027-01-12T08:00:00Z", school: true });
  });
  it("can be missing", () => expect(readExam([], now)).toBeNull());
  it("isn't guessed from an answer that makes no sense", () => expect(() => readExam({ error: "x" }, now)).toThrow());
});

it("counts new, learning and review cards as due", () => {
  const decks = [{ counts: { new: 5, learn: 1, review: 12 } }, { counts: { new: 0, learn: 0, review: 6 } }];
  expect(readCards(decks)).toEqual({ due: 24, fresh: 5 });
  expect(cardsText(1)).toBe("1 card due");
});

it("reads Study's timer", () => {
  expect(readTimer(null)).toBeNull();
  expect(readTimer({ subject: { name: "Physics" }, state: { status: "waiting" } })).toEqual({ subject: "Physics", paused: true });
});

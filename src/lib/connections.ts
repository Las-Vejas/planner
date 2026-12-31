import { z } from "zod";

/** Another app: `off` isn't set up, `down` doesn't answer, `refused` doesn't accept the token. */
export type Connection<T> = { state: "off" | "down" | "refused" } | { state: "ok"; url: string; data: T };

export type Exam = { title: string; subject: string; startsAt: string; school: boolean };
export type StudyTimer = { subject: string | null; paused: boolean };
export type StudyNow = { exam: Exam | null; timer: StudyTimer | null };
export type CardsNow = { due: number; fresh: number };

export type Connections = { study: Connection<StudyNow>; recall: Connection<CardsNow> };

const testsSchema = z.array(
  z.object({ title: z.string(), kind: z.string(), startsAt: z.string(), subject: z.object({ name: z.string() }) }),
);
const timerSchema = z
  .object({ subject: z.object({ name: z.string() }).nullable(), state: z.object({ status: z.string() }) })
  .nullable();
const decksSchema = z.array(
  z.object({ counts: z.object({ new: z.number(), learn: z.number(), review: z.number() }) }),
);

/** The first exam still ahead. Study also lists ones waiting for a result, and past papers set for practice. */
export function readExam(raw: unknown, now: Date): Exam | null {
  const [next] = testsSchema
    .parse(raw)
    .filter((t) => t.kind !== "PAST_PAPER" && Date.parse(t.startsAt) > now.getTime())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (!next) return null;
  return {
    title: next.title,
    subject: next.subject.name,
    startsAt: next.startsAt,
    school: next.kind === "SCHOOL_TEST",
  };
}

export function readTimer(raw: unknown): StudyTimer | null {
  const timer = timerSchema.parse(raw);
  return timer && { subject: timer.subject?.name ?? null, paused: timer.state.status !== "running" };
}

/** Everything Recall would show now, counted the same way as its own "to study". */
export function readCards(raw: unknown): CardsNow {
  const decks = decksSchema.parse(raw);
  const fresh = decks.reduce((n, d) => n + d.counts.new, 0);
  return { due: decks.reduce((n, d) => n + d.counts.learn + d.counts.review, fresh), fresh };
}

export const cardsText = (n: number) => `${n} ${n === 1 ? "card" : "cards"} due`;

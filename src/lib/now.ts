import type { Block } from "@/db/schema";
import { toMinutes } from "./dates";

export type Featured = { block: Block; state: "now" | "next" };

const start = (b: Block) => toMinutes(b.startTime);
const end = (b: Block) => start(b) + b.durationMin;

/** The block that belongs on the colour: the one on now, or else the next one. Done blocks never count. */
export function pickFeatured(blocks: Block[], minutes: number): Featured | null {
  const open = blocks.filter((b) => !b.done);
  const now = open.find((b) => start(b) <= minutes && minutes < end(b));
  if (now) return { block: now, state: "now" };
  const next = open.filter((b) => start(b) > minutes).sort((a, b) => start(a) - start(b))[0];
  return next ? { block: next, state: "next" } : null;
}

/** Splits the rest of the day into what is still to come and what is over or done. */
export function splitDay(blocks: Block[], minutes: number, featuredId: number | null) {
  const rest = blocks.filter((b) => b.id !== featuredId);
  const isEarlier = (b: Block) => b.done || end(b) <= minutes;
  return { later: rest.filter((b) => !isEarlier(b)), earlier: rest.filter(isEarlier) };
}

/** Seconds a timer for this block should start with: until it ends if it is on now, else its full length. */
export function timerSeconds(block: Block, now: Date, minutes: number): number {
  if (start(block) <= minutes && minutes < end(block)) return (end(block) - minutes) * 60 - now.getSeconds();
  return block.durationMin * 60;
}

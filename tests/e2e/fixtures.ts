import { test as base, expect } from "@playwright/test";
import postgres from "postgres";
import { todayLocal } from "../../src/lib/dates";
import type { AppsState } from "./apps";
import { APPS_URL, DATABASE_URL } from "./ports";

type Sql = ReturnType<typeof postgres>;
type NewBlock = { date?: string; startTime: string; durationMin: number; kind: string; done?: boolean };

/** Every test starts with an empty plan and fails if the page reports an error. */
export const test = base.extend<{ sql: Sql; addBlocks: (blocks: NewBlock[]) => Promise<void>; watch: void; setApps: (state: AppsState) => Promise<string[]> }>({
  sql: async ({}, provide) => {
    const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });
    await sql`truncate days, blocks, habits, habit_logs, exams, books, reading_logs, drinks restart identity cascade`;
    await provide(sql);
    await sql.end();
  },
  addBlocks: async ({ sql }, provide) => {
    await provide(async (blocks) => {
      for (const [position, b] of blocks.entries()) {
        const date = b.date ?? todayLocal();
        await sql`insert into days (date, type) values (${date}, 'study') on conflict do nothing`;
        await sql`insert into blocks (date, position, start_time, kind, duration_min, done)
          values (${date}, ${position}, ${b.startTime}, ${b.kind}, ${b.durationMin}, ${b.done ?? false})`;
      }
    });
  },
  /** Sets what the pretend Study and Recall say. Without it, both are down. Gives back the timers started so far. */
  setApps: async ({}, provide) => {
    const set = async (state: AppsState) => {
      const res = await fetch(`${APPS_URL}/set`, { method: "POST", body: JSON.stringify(state) });
      return (await res.json()) as string[];
    };
    await provide(set);
    await set({});
  },
  watch: [
    async ({ page, sql }, provide) => {
      void sql;
      const problems: string[] = [];
      page.on("pageerror", (err) => problems.push(err.message));
      page.on("console", (msg) => msg.type() === "error" && problems.push(msg.text()));
      page.on("response", (res) => res.status() >= 500 && problems.push(`${res.status()} ${res.url()}`));
      await provide();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

/** Two blocks that fill the whole day, so one is always on now, whatever the time is. */
export const ALL_DAY = [
  { startTime: "00:00", durationMin: 720, kind: "piano" },
  { startTime: "12:00", durationMin: 720, kind: "reading" },
];

export { expect };

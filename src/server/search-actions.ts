"use server";

import { and, asc, desc, eq, gte, ilike, inArray, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { blocks, subjects } from "@/db/schema";
import { ACTIVITIES, OTHER_KINDS } from "@/lib/activities";
import { todayLocal } from "@/lib/dates";

const UPCOMING = 12;
const PAST = 6;

/** Blocks whose activity, subject or note contains the text: upcoming ones first, then the latest past ones. */
export async function searchBlocks(text: string) {
  const query = String(text).trim().slice(0, 80);
  if (!query) return [];
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const kinds = OTHER_KINDS.filter((k) => ACTIVITIES[k].label.toLowerCase().includes(query.toLowerCase()));
  const matches = or(
    ilike(subjects.name, pattern),
    ilike(blocks.note, pattern),
    kinds.length ? inArray(blocks.kind, kinds) : undefined,
  );
  const today = todayLocal();
  const select = () =>
    db
      .select({
        id: blocks.id,
        date: blocks.date,
        startTime: blocks.startTime,
        kind: blocks.kind,
        subject: subjects.name,
        note: blocks.note,
        done: blocks.done,
      })
      .from(blocks)
      .leftJoin(subjects, eq(blocks.subjectId, subjects.id));

  const [upcoming, past] = await Promise.all([
    select().where(and(gte(blocks.date, today), matches)).orderBy(asc(blocks.date), asc(blocks.position)).limit(UPCOMING),
    select().where(and(lt(blocks.date, today), matches)).orderBy(desc(blocks.date), asc(blocks.position)).limit(PAST),
  ]);
  return [...upcoming, ...past].map(({ subject, ...hit }) => ({
    ...hit,
    label: hit.kind === "subject" ? (subject ?? "Subject") : ACTIVITIES[hit.kind].label,
  }));
}

export type SearchHit = Awaited<ReturnType<typeof searchBlocks>>[number];

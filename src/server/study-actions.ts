"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { blocks, subjects } from "@/db/schema";
import { startInStudy, type StartResult } from "./connections";

/** Starts Study's timer on the subject of this block. */
export async function startStudyTimer(blockId: number): Promise<StartResult> {
  if (!Number.isInteger(blockId)) return { ok: false, error: "Unknown block" };
  const [row] = await db
    .select({ subject: subjects.name })
    .from(blocks)
    .innerJoin(subjects, eq(blocks.subjectId, subjects.id))
    .where(eq(blocks.id, blockId));
  return row ? startInStudy(row.subject) : { ok: false, error: "This block has no subject" };
}

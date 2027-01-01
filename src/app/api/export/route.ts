import { connection } from "next/server";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { todayLocal } from "@/lib/dates";

const TABLES = {
  subjects: schema.subjects,
  exams: schema.exams,
  topics: schema.topics,
  days: schema.days,
  blocks: schema.blocks,
  templateBlocks: schema.templateBlocks,
  exercises: schema.exercises,
  workoutTemplates: schema.workoutTemplates,
  workoutTemplateExercises: schema.workoutTemplateExercises,
  workoutSessions: schema.workoutSessions,
  workoutSets: schema.workoutSets,
  pieces: schema.pieces,
  practiceLogs: schema.practiceLogs,
  practiceLogPieces: schema.practiceLogPieces,
  books: schema.books,
  readingLogs: schema.readingLogs,
  habits: schema.habits,
  habitLogs: schema.habitLogs,
  drinks: schema.drinks,
};

/** Downloads every table as one JSON file. */
export async function GET() {
  await connection();
  const entries = await Promise.all(
    Object.entries(TABLES).map(async ([name, table]) => [name, await db.select().from(table)] as const),
  );
  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), version: 1, data: Object.fromEntries(entries) },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="planner-export-${todayLocal()}.json"`,
    },
  });
}

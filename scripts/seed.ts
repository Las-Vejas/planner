/**
 * Seeds subjects, the Push/Pull/Legs workouts and the planner templates.
 * Safe to run on every start: each part is only inserted when its table is empty.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { seedSubjects, seedTemplates, seedWorkouts } from "../src/db/seed-data";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema });

  await db.transaction(async (tx) => {
    if ((await tx.select().from(schema.subjects).limit(1)).length === 0) {
      await tx.insert(schema.subjects).values(seedSubjects.map((s, i) => ({ ...s, sortOrder: i })));
      console.log("Seeded subjects");
    }

    if ((await tx.select().from(schema.exercises).limit(1)).length === 0) {
      for (const [i, w] of seedWorkouts.entries()) {
        const [tpl] = await tx.insert(schema.workoutTemplates).values({ name: w.name, sortOrder: i }).returning();
        const inserted = await tx
          .insert(schema.exercises)
          .values(w.exercises.map(({ name, equipment }) => ({ name, equipment })))
          .returning();
        await tx.insert(schema.workoutTemplateExercises).values(
          w.exercises.map((e, position) => ({
            templateId: tpl.id,
            exerciseId: inserted.find((x) => x.name === e.name)!.id,
            position,
            targetSets: e.sets,
            targetReps: e.reps,
            targetWeightKg: e.weightKg ?? null,
          })),
        );
      }
      console.log("Seeded exercises and workouts");
    }

    if ((await tx.select().from(schema.templateBlocks).limit(1)).length === 0) {
      const rows = Object.entries(seedTemplates).flatMap(([dayType, list]) =>
        list.map((b, position) => ({
          dayType: dayType as schema.DayType,
          position,
          startTime: b.startTime,
          kind: b.kind,
          subjectSlot: b.subjectSlot ?? null,
          durationMin: b.durationMin,
          weekdays: b.weekdays ?? null,
        })),
      );
      await tx.insert(schema.templateBlocks).values(rows);
      console.log("Seeded planner templates");
    }
  });

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

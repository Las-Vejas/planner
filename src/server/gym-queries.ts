import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  exercises,
  workoutSessions,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
} from "@/db/schema";
import { nextInRotation, type WorkoutSet } from "@/lib/workouts";

const HISTORY_LENGTH = 30;

type LoggedExercise = { exerciseId: number; name: string; equipment: string | null; sets: WorkoutSet[] };

/** Preset workouts with the numbers from last time, the next one in the rotation, and past sessions. */
export async function getGymData() {
  const [templates, planned, sessionRows, setRows] = await Promise.all([
    db.select().from(workoutTemplates).orderBy(asc(workoutTemplates.sortOrder), asc(workoutTemplates.id)),
    db
      .select({
        id: workoutTemplateExercises.id,
        templateId: workoutTemplateExercises.templateId,
        exerciseId: exercises.id,
        name: exercises.name,
        equipment: exercises.equipment,
        sets: workoutTemplateExercises.targetSets,
        reps: workoutTemplateExercises.targetReps,
        weightKg: workoutTemplateExercises.targetWeightKg,
      })
      .from(workoutTemplateExercises)
      .innerJoin(exercises, eq(exercises.id, workoutTemplateExercises.exerciseId))
      .orderBy(asc(workoutTemplateExercises.position)),
    db.select().from(workoutSessions).orderBy(desc(workoutSessions.date), desc(workoutSessions.id)),
    db
      .select({
        sessionId: workoutSets.sessionId,
        exerciseId: exercises.id,
        name: exercises.name,
        equipment: exercises.equipment,
        weightKg: workoutSets.weightKg,
        reps: workoutSets.reps,
      })
      .from(workoutSets)
      .innerJoin(exercises, eq(exercises.id, workoutSets.exerciseId))
      .orderBy(asc(workoutSets.id)),
  ]);

  // Sets are in the order they were saved, so exercises keep the order of the workout.
  const logged = new Map<number, Map<number, LoggedExercise>>();
  for (const { sessionId, exerciseId, name, equipment, weightKg, reps } of setRows) {
    const session = logged.get(sessionId) ?? new Map<number, LoggedExercise>();
    logged.set(sessionId, session);
    const exercise = session.get(exerciseId) ?? { exerciseId, name, equipment, sets: [] };
    session.set(exerciseId, exercise);
    exercise.sets.push({ weightKg, reps });
  }

  const sessions = sessionRows.map((s) => ({
    id: s.id,
    date: s.date,
    templateId: s.templateId,
    name: templates.find((t) => t.id === s.templateId)?.name ?? "Workout",
    durationMin:
      s.startedAt && s.finishedAt ? Math.round((s.finishedAt.getTime() - s.startedAt.getTime()) / 60_000) : null,
    exercises: [...(logged.get(s.id)?.values() ?? [])],
  }));

  /** The latest time an exercise was done, in any workout. */
  const lastTime = new Map<number, { date: string; sets: WorkoutSet[] }>();
  for (const { date, exercises: done } of sessions) {
    for (const e of done) if (!lastTime.has(e.exerciseId)) lastTime.set(e.exerciseId, { date, sets: e.sets });
  }

  const workouts = templates.map((t) => ({
    id: t.id,
    name: t.name,
    inRotation: t.inRotation,
    lastDate: sessions.find((s) => s.templateId === t.id)?.date ?? null,
    exercises: planned
      .filter((p) => p.templateId === t.id)
      .map((p) => ({ ...p, last: lastTime.get(p.exerciseId) ?? null })),
  }));

  return {
    workouts,
    nextId: nextInRotation(workouts, sessions.map((s) => s.templateId))?.id ?? null,
    sessions: sessions.slice(0, HISTORY_LENGTH),
  };
}

export type GymData = Awaited<ReturnType<typeof getGymData>>;
export type GymWorkout = GymData["workouts"][number];
export type GymSession = GymData["sessions"][number];

/** Workout types and the sums behind the Gym page. No database or browser code. */

export type WorkoutSet = { weightKg: number; reps: number };

export type ExerciseSets = { name: string; equipment: string | null; sets: WorkoutSet[] };

/** What a workout says about itself, used to check that every set was read. */
export type WorkoutTotals = {
  exercises: number | null;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
};

/** What was read from screenshots. Null = not visible. */
export type ScannedWorkout = {
  name: string | null;
  date: string | null;
  startTime: string | null;
  durationMin: number | null;
  exercises: {
    name: string;
    equipment: string | null;
    sets: { weightKg: number | null; reps: number | null }[];
  }[];
  totals: WorkoutTotals;
};

/** One exercise of a preset workout. Weight 0 = bodyweight, null = not filled in yet. */
export type PresetExercise = {
  name: string;
  equipment: string | null;
  sets: number;
  reps: number;
  weightKg: number | null;
};

/** A checked workout, ready to save. */
export type WorkoutInput = {
  /** An existing workout, or the name of a new one. */
  workout: { id: number } | { name: string };
  date: string;
  startTime: string | null;
  durationMin: number | null;
  exercises: ExerciseSets[];
};

const same = (a: string | null, b: string | null) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

export const sameExercise = (
  a: { name: string; equipment: string | null },
  b: { name: string; equipment: string | null },
) => same(a.name, b.name) && same(a.equipment, b.equipment);

export const findByName = <T extends { name: string }>(list: T[], name: string | null) =>
  name?.trim() ? list.find((item) => same(item.name, name)) : undefined;

/** The workout after the last one done. Workouts outside the rotation don't move it. */
export function nextInRotation<T extends { id: number; inRotation: boolean }>(
  workouts: T[],
  /** Newest first. */
  doneIds: (number | null)[],
): T | null {
  const rotation = workouts.filter((w) => w.inRotation);
  const last = doneIds.find((id) => rotation.some((w) => w.id === id));
  const index = rotation.findIndex((w) => w.id === last);
  return rotation[(index + 1) % rotation.length] ?? null;
}

/** Accepts a decimal comma. Null when empty, NaN when it isn't a number. */
export function parseNumber(value: string): number | null {
  const trimmed = value.trim();
  return trimmed ? Number(trimmed.replace(",", ".")) : null;
}

const kg = (weight: number) => (weight === 0 ? "Bodyweight" : `${weight} kg`);

/** "40 kg × 12, 12, 12", or "20 kg × 9, 17.5 kg × 11, 10" when the weight changes. */
export function formatSets(sets: WorkoutSet[]): string {
  return sets
    .map((s, i) => (i > 0 && sets[i - 1].weightKg === s.weightKg ? `${s.reps}` : `${kg(s.weightKg)} × ${s.reps}`))
    .join(", ");
}

export function sumSets(exercises: { sets: WorkoutSet[] }[]) {
  const sets = exercises.flatMap((e) => e.sets);
  return {
    exercises: exercises.length,
    sets: sets.length,
    reps: sets.reduce((sum, s) => sum + s.reps, 0),
    weightKg: sets.reduce((sum, s) => sum + s.reps * s.weightKg, 0),
  };
}

/** What doesn't add up between the sets and the totals on the screenshots. */
export function checkTotals(exercises: { sets: WorkoutSet[] }[], totals: WorkoutTotals): string[] {
  const got = sumSets(exercises);
  const problems: string[] = [];
  const check = (unit: string, have: number, want: number | null, slack = 0) => {
    if (want !== null && Math.abs(have - want) > slack) problems.push(`${round(have)} of ${round(want)} ${unit}`);
  };
  check("exercises", got.exercises, totals.exercises);
  check("sets", got.sets, totals.sets);
  check("reps", got.reps, totals.reps);
  // The total on the screenshot is rounded.
  check("kg", got.weightKg, totals.weightKg, 1);
  return problems;
}

const round = (n: number) => Math.round(n * 10) / 10;

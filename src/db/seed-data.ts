import type { ActivityKind, DayType } from "./schema";

export const seedSubjects = [
  { name: "Physics", color: "#3b82f6" },
  { name: "Math", color: "#8b5cf6" },
  { name: "Biology", color: "#10b981" },
  { name: "Computer Science", color: "#f97316" },
];

export const seedExercises = [
  { name: "Bench Press", muscleGroup: "Chest" },
  { name: "Overhead Press", muscleGroup: "Shoulders" },
  { name: "Incline Dumbbell Press", muscleGroup: "Chest" },
  { name: "Lateral Raise", muscleGroup: "Shoulders" },
  { name: "Triceps Pushdown", muscleGroup: "Triceps" },
  { name: "Deadlift", muscleGroup: "Back" },
  { name: "Pull-up", muscleGroup: "Back" },
  { name: "Barbell Row", muscleGroup: "Back" },
  { name: "Face Pull", muscleGroup: "Shoulders" },
  { name: "Biceps Curl", muscleGroup: "Biceps" },
  { name: "Squat", muscleGroup: "Legs" },
  { name: "Romanian Deadlift", muscleGroup: "Hamstrings" },
  { name: "Leg Press", muscleGroup: "Legs" },
  { name: "Leg Curl", muscleGroup: "Hamstrings" },
  { name: "Calf Raise", muscleGroup: "Calves" },
];

/** [exercise name, sets, reps] */
export const seedWorkouts: { name: string; exercises: [string, number, number][] }[] = [
  {
    name: "Push",
    exercises: [
      ["Bench Press", 4, 8],
      ["Overhead Press", 3, 8],
      ["Incline Dumbbell Press", 3, 10],
      ["Lateral Raise", 3, 12],
      ["Triceps Pushdown", 3, 12],
    ],
  },
  {
    name: "Pull",
    exercises: [
      ["Deadlift", 3, 5],
      ["Pull-up", 3, 8],
      ["Barbell Row", 3, 8],
      ["Face Pull", 3, 15],
      ["Biceps Curl", 3, 12],
    ],
  },
  {
    name: "Legs",
    exercises: [
      ["Squat", 4, 6],
      ["Romanian Deadlift", 3, 8],
      ["Leg Press", 3, 10],
      ["Leg Curl", 3, 12],
      ["Calf Raise", 4, 12],
    ],
  },
];

type SeedTemplateBlock = {
  startTime: string;
  kind: ActivityKind;
  durationMin: number;
  subjectSlot?: 1 | 2;
  weekdays?: number[];
};

const GYM_DAYS = [1, 3, 5, 6]; // Mon, Wed, Fri, Sat
const WALK_DAYS = [2, 4, 7]; // Tue, Thu, Sun

const habits: SeedTemplateBlock[] = [
  { startTime: "15:00", kind: "piano", durationMin: 45 },
  { startTime: "16:30", kind: "gym", durationMin: 90, weekdays: GYM_DAYS },
  { startTime: "16:30", kind: "walk", durationMin: 30, weekdays: WALK_DAYS },
  { startTime: "21:00", kind: "flashcards", durationMin: 20 },
  { startTime: "21:30", kind: "reading", durationMin: 30 },
];

export const seedTemplates: Record<DayType, SeedTemplateBlock[]> = {
  study: [
    { startTime: "09:30", kind: "subject", subjectSlot: 1, durationMin: 120 },
    { startTime: "13:00", kind: "subject", subjectSlot: 2, durationMin: 90 },
    ...habits,
  ],
  light: [
    { startTime: "09:30", kind: "subject", subjectSlot: 1, durationMin: 90 },
    { startTime: "13:00", kind: "subject", subjectSlot: 2, durationMin: 60 },
    ...habits,
  ],
  rest: [
    { startTime: "15:00", kind: "piano", durationMin: 20 },
    { startTime: "21:30", kind: "reading", durationMin: 30 },
  ],
};

import type { ActivityKind, DayType } from "./schema";

export const seedSubjects = [
  { name: "Physics", color: "#3b82f6" },
  { name: "Math", color: "#8b5cf6" },
  { name: "Biology", color: "#10b981" },
  { name: "Computer Science", color: "#f97316" },
];

type SeedExercise = { name: string; equipment: string; sets: number; reps: number; weightKg?: number };

/** Weights are only filled in where they are known. The rest are added on the Gym page. */
export const seedWorkouts: { name: string; exercises: SeedExercise[] }[] = [
  {
    name: "Push",
    exercises: [
      { name: "Chest Press", equipment: "Machine", sets: 3, reps: 12, weightKg: 37.5 },
      { name: "Shoulder Press", equipment: "Machine", sets: 3, reps: 10, weightKg: 17.5 },
      { name: "Pec Deck Fly", equipment: "Machine", sets: 3, reps: 12, weightKg: 40 },
      { name: "Lateral Raise", equipment: "Dumbbell", sets: 3, reps: 12 },
      { name: "Triceps Pushdown", equipment: "Cable", sets: 3, reps: 12 },
    ],
  },
  {
    name: "Pull",
    exercises: [
      { name: "Lat Pulldown", equipment: "Cable (Single)", sets: 3, reps: 12, weightKg: 45 },
      { name: "Seated Row", equipment: "Machine", sets: 3, reps: 12 },
      { name: "Face Pull", equipment: "Cable", sets: 3, reps: 15 },
      { name: "Preacher Curl", equipment: "Machine", sets: 3, reps: 10, weightKg: 20 },
      { name: "Hammer Curl", equipment: "Dumbbell", sets: 3, reps: 12 },
    ],
  },
  {
    name: "Legs",
    exercises: [
      { name: "Leg Press", equipment: "Machine", sets: 3, reps: 10 },
      { name: "Romanian Deadlift", equipment: "Dumbbell", sets: 3, reps: 10 },
      { name: "Leg Extension", equipment: "Machine", sets: 3, reps: 12 },
      { name: "Leg Curl", equipment: "Machine", sets: 3, reps: 12 },
      { name: "Calf Raise", equipment: "Machine", sets: 4, reps: 12 },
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

import type { ActivityKind, DayType } from "@/db/schema";

export const ACTIVITY_KINDS = [
  "subject",
  "piano",
  "gym",
  "reading",
  "flashcards",
  "walk",
  "break",
] as const satisfies readonly ActivityKind[];

/** Non-subject activities with their fixed label and colour. */
export const ACTIVITIES: Record<Exclude<ActivityKind, "subject">, { label: string; color: string }> = {
  piano: { label: "Piano", color: "#ec4899" },
  gym: { label: "Gym", color: "#ef4444" },
  reading: { label: "Reading", color: "#eab308" },
  flashcards: { label: "Flashcards", color: "#06b6d4" },
  walk: { label: "Walk", color: "#84cc16" },
  break: { label: "Break", color: "#94a3b8" },
};

export const OTHER_KINDS = Object.keys(ACTIVITIES) as Exclude<ActivityKind, "subject">[];

export const DAY_TYPES = ["study", "light", "rest"] as const satisfies readonly DayType[];

export const DAY_TYPE_LABELS: Record<DayType, string> = {
  study: "Study",
  light: "Light",
  rest: "Rest",
};

type SubjectLike = { id: number; name: string; color: string };

export function activityLabel(
  kind: ActivityKind,
  subjectId: number | null,
  subjects: SubjectLike[],
): string {
  if (kind !== "subject") return ACTIVITIES[kind].label;
  return subjects.find((s) => s.id === subjectId)?.name ?? "Subject";
}

export function activityColor(
  kind: ActivityKind,
  subjectId: number | null,
  subjects: SubjectLike[],
): string {
  if (kind !== "subject") return ACTIVITIES[kind].color;
  return subjects.find((s) => s.id === subjectId)?.color ?? "#64748b";
}

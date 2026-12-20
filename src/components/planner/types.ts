import type { Block, DayType } from "@/db/schema";

export type SubjectOption = { id: number; name: string; color: string };

export type DayViewData = {
  date: string;
  /** Type shown (saved type, or the default when the day has no row yet). */
  type: DayType;
  savedType: DayType | null;
  blocks: Block[];
  subjects: SubjectOption[];
};

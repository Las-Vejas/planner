import { BookOpen, Coffee, Dumbbell, Footprints, Layers, Music, NotebookPen, type LucideIcon } from "lucide-react";
import type { ActivityKind } from "@/db/schema";

const ICONS: Record<ActivityKind, LucideIcon> = {
  subject: NotebookPen,
  piano: Music,
  gym: Dumbbell,
  reading: BookOpen,
  flashcards: Layers,
  walk: Footprints,
  break: Coffee,
};

export function ActivityIcon({ kind }: { kind: ActivityKind }) {
  const Icon = ICONS[kind];
  return <Icon aria-hidden />;
}

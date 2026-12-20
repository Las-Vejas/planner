"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import type { Block } from "@/db/schema";
import { activityColor, activityLabel } from "@/lib/activities";
import { addMinutesToTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { SubjectOption } from "./types";

export function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m}`;
}

type Props = {
  block: Block;
  subjects: SubjectOption[];
  reorder: boolean;
  isFirst: boolean;
  isLast: boolean;
  onToggle: (done: boolean) => void;
  onEdit: () => void;
  onMove: (direction: "up" | "down") => void;
};

export function BlockRow({ block, subjects, reorder, isFirst, isLast, onToggle, onEdit, onMove }: Props) {
  const label = activityLabel(block.kind, block.subjectId, subjects);
  const color = activityColor(block.kind, block.subjectId, subjects);

  return (
    <li className="flex items-stretch overflow-hidden rounded-xl border bg-card">
      <span aria-hidden className="w-1.5 shrink-0" style={{ backgroundColor: color }} />
      <button
        type="button"
        onClick={onEdit}
        className={cn("min-h-14 flex-1 px-3 py-2 text-left", block.done && "opacity-50")}
      >
        <div className="text-xs text-muted-foreground tabular-nums">
          {block.startTime}–{addMinutesToTime(block.startTime, block.durationMin)} · {formatDuration(block.durationMin)}
        </div>
        <div className={cn("font-medium", block.done && "line-through")}>{label}</div>
        {block.note && <div className="line-clamp-2 text-sm text-muted-foreground">{block.note}</div>}
      </button>

      {reorder ? (
        <div className="flex items-center pr-1">
          <Button variant="ghost" size="icon" aria-label="Move up" disabled={isFirst} onClick={() => onMove("up")}>
            <ChevronUp className="size-5" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Move down" disabled={isLast} onClick={() => onMove("down")}>
            <ChevronDown className="size-5" />
          </Button>
        </div>
      ) : (
        <label className="flex w-14 shrink-0 cursor-pointer items-center justify-center">
          <Checkbox
            checked={block.done}
            onCheckedChange={(v) => onToggle(v === true)}
            aria-label={`Mark ${label} done`}
          />
        </label>
      )}
    </li>
  );
}

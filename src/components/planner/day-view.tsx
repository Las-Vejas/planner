"use client";

import { useState } from "react";
import { ArrowUpDown, Plus, Undo2 } from "lucide-react";
import { formatLong } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { BlockDialog } from "./block-dialog";
import { BlockRow, formatDuration } from "./block-row";
import { DayTypePicker } from "./day-type-picker";
import type { DayViewData } from "./types";
import { useDay } from "./use-day";

/** One day's blocks with add/edit/delete/reorder and undo. Render with `key={date}`. */
export function DayView({ data, showDate = true }: { data: DayViewData; showDate?: boolean }) {
  const { date, subjects } = data;
  const day = useDay(data);
  const [reorder, setReorder] = useState(false);

  return (
    <section className="grid gap-4">
      <div className="grid gap-3">
        {showDate && <h2 className="text-lg font-semibold">{formatLong(date)}</h2>}
        <DayTypePicker
          className="w-full"
          value={day.dayType}
          onChange={day.changeType}
        />
        <div className="flex items-center gap-1">
          <p className="flex-1 text-sm text-muted-foreground">
            {day.blocks.length === 0
              ? "Nothing planned"
              : `${formatDuration(day.doneMin)} of ${formatDuration(day.planned)} done`}
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Undo last change"
            disabled={!day.canUndo}
            onClick={day.undo}
          >
            <Undo2 className="size-5" />
          </Button>
          <Button
            variant={reorder ? "secondary" : "ghost"}
            size="icon"
            aria-label="Reorder blocks"
            aria-pressed={reorder}
            disabled={day.blocks.length < 2}
            onClick={() => setReorder((r) => !r)}
          >
            <ArrowUpDown className="size-5" />
          </Button>
          <Button size="icon" aria-label="Add block" onClick={day.openNew}>
            <Plus className="size-5" />
          </Button>
        </div>
      </div>

      {day.blocks.length > 0 && (
        <ul className="grid gap-2">
          {day.blocks.map((block, i) => (
            <BlockRow
              key={block.id}
              block={block}
              subjects={subjects}
              reorder={reorder}
              isFirst={i === 0}
              isLast={i === day.blocks.length - 1}
              onToggle={(done) => day.toggle(block.id, done)}
              onEdit={() => day.openEdit(block)}
              onMove={(direction) => day.move(block.id, direction)}
            />
          ))}
        </ul>
      )}

      <BlockDialog {...day.dialogProps} />
    </section>
  );
}

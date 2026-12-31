"use client";

import { ArrowUpDown, ChevronDown, ChevronUp, Plus, Undo2 } from "lucide-react";
import type { Block } from "@/db/schema";
import { SHEET_ICON } from "@las-vejas/field/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { activityColor, activityLabel } from "@/lib/activities";
import { formatDuration } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { ActivityIcon } from "./activity-icon";
import { DayTypePicker } from "./day-type-picker";
import type { SubjectOption } from "./types";
import type { useDay } from "./use-day";

type Day = ReturnType<typeof useDay>;

const HEAD_ICON = cn(
  SHEET_ICON,
  "text-field-muted disabled:cursor-default disabled:opacity-40 aria-pressed:bg-field-sunk aria-pressed:text-field-ink",
);

/** The sheet's heading with undo, reorder and (on wide screens; phones have the round button) add. */
export function DayHead({
  title,
  day,
  reorder,
  onReorder,
}: {
  title: string;
  day: Day;
  reorder: boolean;
  onReorder: (reorder: boolean) => void;
}) {
  return (
    <div className="mb-1.5 flex min-h-11 items-center gap-0.5">
      <div className="flex-1">
        <h2 className="text-[17px] font-[550] tracking-[-0.015em]">{title}</h2>
      </div>
      <button
        type="button"
        className={HEAD_ICON}
        aria-label="Undo last change"
        disabled={!day.canUndo}
        onClick={day.undo}
      >
        <Undo2 aria-hidden />
      </button>
      <button
        type="button"
        className={HEAD_ICON}
        aria-label="Reorder blocks"
        aria-pressed={reorder}
        disabled={day.blocks.length < 2}
        onClick={() => onReorder(!reorder)}
      >
        <ArrowUpDown aria-hidden />
      </button>
      <button
        type="button"
        className="ml-2 hidden h-10 items-center gap-2 rounded-xl bg-field-accent px-3.5 text-[15px] font-[550] text-field-on-accent md:flex"
        onClick={day.openNew}
      >
        <Plus aria-hidden />
        Add block
      </button>
    </div>
  );
}

/** Blocks as rows on the sheet: tap to edit, tick when done. With `reorder`, arrows replace the ticks. */
export function DayRows({
  blocks,
  day,
  cards,
  reorder = false,
}: {
  blocks: Block[];
  day: Day;
  /** Said on flashcard blocks that aren't done yet, such as "24 cards due". */
  cards?: string;
  reorder?: boolean;
}) {
  return (
    <ul>
      {blocks.map((b, i) => (
        <Row
          key={b.id}
          block={b}
          extra={b.kind === "flashcards" && !b.done ? cards : undefined}
          subjects={day.dialogProps.subjects}
          onEdit={() => day.openEdit(b)}
          onToggle={(done) => day.toggle(b.id, done)}
          reorder={
            reorder
              ? { first: i === 0, last: i === blocks.length - 1, move: (direction) => day.move(b.id, direction) }
              : undefined
          }
        />
      ))}
    </ul>
  );
}

/** Beside the day's blocks: how much is done, and what kind of day it is. */
export function DayAside({ title, day, children }: { title: string; day: Day; children?: React.ReactNode }) {
  return (
    <>
      <div className="mt-7 md:mt-2.5 md:max-[1081px]:group-data-[sidebar=true]/sheet:mt-7">
        <h3 className="mb-2.5 text-[15px] font-[550]">{title}</h3>
        <strong className="block text-[32px] leading-[1.1] font-medium tracking-[-0.035em]">
          {formatDuration(day.doneMin)}
        </strong>
        <p className="text-[14px] text-field-muted">
          {day.planned ? `of ${formatDuration(day.planned)} planned` : "Nothing planned yet"}
        </p>
        <div className="mt-3.5 h-1.5 overflow-hidden rounded-[3px] bg-field-sunk" aria-hidden>
          <i
            className="block h-full rounded-[3px] bg-field-accent transition-[width] duration-field-move ease-field"
            style={{ width: `${day.planned ? (day.doneMin / day.planned) * 100 : 0}%` }}
          />
        </div>
      </div>
      {children}
      <div className="mt-7">
        <h3 className="mb-2.5 text-[15px] font-[550]">Kind of day</h3>
        <DayTypePicker className="w-full" value={day.dayType} onChange={day.changeType} />
      </div>
    </>
  );
}

function Row({
  block,
  extra,
  subjects,
  onEdit,
  onToggle,
  reorder,
}: {
  block: Block;
  extra?: string;
  subjects: SubjectOption[];
  onEdit: () => void;
  onToggle: (done: boolean) => void;
  reorder?: { first: boolean; last: boolean; move: (direction: "up" | "down") => void };
}) {
  const label = activityLabel(block.kind, block.subjectId, subjects);
  return (
    <li className="flex min-h-16 items-center border-b border-field-line last:border-b-0">
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-3.5 self-stretch py-[9px] text-left [&>svg]:text-field-muted"
        aria-label={`Edit ${label}, ${block.startTime}`}
        onClick={onEdit}
      >
        <ActivityIcon kind={block.kind} />
        <span className="min-w-0 flex-1">
          <b
            className={cn(
              "block truncate text-[16px] leading-[1.4] font-[550]",
              block.done && "text-field-muted line-through",
            )}
          >
            {label}
          </b>
          <small className="block truncate text-[14px] leading-[1.4] text-field-muted">
            {block.kind === "subject" && (
              <span
                aria-hidden
                className="mr-1.5 inline-block size-2 rounded-full"
                style={{ backgroundColor: activityColor(block.kind, block.subjectId, subjects) }}
              />
            )}
            {formatDuration(block.durationMin)}
            {extra && `, ${extra}`}
            {block.note && `, ${block.note}`}
          </small>
        </span>
        <time className={cn("text-[15px] font-medium", block.done && "text-field-muted")}>{block.startTime}</time>
      </button>
      {reorder ? (
        <>
          <button
            type="button"
            className={cn(SHEET_ICON, "disabled:opacity-40")}
            aria-label={`Move ${label} up`}
            disabled={reorder.first}
            onClick={() => reorder.move("up")}
          >
            <ChevronUp aria-hidden />
          </button>
          <button
            type="button"
            className={cn(SHEET_ICON, "disabled:opacity-40")}
            aria-label={`Move ${label} down`}
            disabled={reorder.last}
            onClick={() => reorder.move("down")}
          >
            <ChevronDown aria-hidden />
          </button>
        </>
      ) : (
        <label className="flex size-11 cursor-pointer items-center justify-end">
          <Checkbox
            className="[&_svg]:size-[18px]"
            checked={block.done}
            onCheckedChange={(v) => onToggle(v === true)}
            aria-label={`Mark ${label} done`}
          />
        </label>
      )}
    </li>
  );
}

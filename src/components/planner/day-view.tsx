"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ArrowUpDown, Plus, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { Block, DayType } from "@/db/schema";
import { addMinutesToTime, formatLong } from "@/lib/dates";
import {
  addBlock,
  deleteBlock,
  moveBlock,
  restoreDay,
  setBlockDone,
  setDayType,
  updateBlock,
  type ActionResult,
  type BlockInput,
  type DaySnapshot,
} from "@/server/planner-actions";
import { Button } from "@/components/ui/button";
import { BlockDialog } from "./block-dialog";
import { BlockRow, formatDuration } from "./block-row";
import { DayTypePicker } from "./day-type-picker";
import type { DayViewData } from "./types";

type Optimistic =
  | { type: "done"; id: number; done: boolean }
  | { type: "delete"; id: number }
  | { type: "dayType"; dayType: DayType };

type View = { dayType: DayType; blocks: Block[] };

function reduce(state: View, action: Optimistic): View {
  switch (action.type) {
    case "done":
      return { ...state, blocks: state.blocks.map((b) => (b.id === action.id ? { ...b, done: action.done } : b)) };
    case "delete":
      return { ...state, blocks: state.blocks.filter((b) => b.id !== action.id) };
    case "dayType":
      return { ...state, dayType: action.dayType };
  }
}

const UNDO_LIMIT = 20;

/** One day's blocks with add/edit/delete/reorder and undo. Render with `key={date}`. */
export function DayView({ data, showDate = true }: { data: DayViewData; showDate?: boolean }) {
  const { date, subjects } = data;
  const [view, applyOptimistic] = useOptimistic<View, Optimistic>(
    { dayType: data.type, blocks: data.blocks },
    reduce,
  );
  const [pending, startTransition] = useTransition();
  const [undoStack, setUndoStack] = useState<DaySnapshot[]>([]);
  const [reorder, setReorder] = useState(false);
  const [dialog, setDialog] = useState<{ editing: Block | null; initial: BlockInput } | null>(null);

  /** Runs a change; on success the previous state goes on the undo stack. */
  function run(mutation: () => Promise<ActionResult<unknown>>, optimistic?: Optimistic) {
    const snapshot: DaySnapshot = { type: data.savedType, blocks: data.blocks };
    startTransition(async () => {
      if (optimistic) applyOptimistic(optimistic);
      const result = await mutation();
      if (!result.ok) toast.error(result.error);
      else setUndoStack((s) => [...s.slice(-(UNDO_LIMIT - 1)), snapshot]);
    });
  }

  function undo() {
    const snapshot = undoStack.at(-1);
    if (!snapshot) return;
    setUndoStack((s) => s.slice(0, -1));
    startTransition(async () => {
      const result = await restoreDay(date, snapshot);
      if (!result.ok) toast.error(result.error);
    });
  }

  function openNew() {
    const last = view.blocks.at(-1);
    setDialog({
      editing: null,
      initial: {
        startTime: last ? addMinutesToTime(last.startTime, last.durationMin) : "09:00",
        kind: subjects.length > 0 ? "subject" : "break",
        subjectId: subjects[0]?.id ?? null,
        durationMin: 30,
        note: null,
        done: false,
      },
    });
  }

  function openEdit(block: Block) {
    setDialog({
      editing: block,
      initial: {
        startTime: block.startTime,
        kind: block.kind,
        subjectId: block.subjectId,
        durationMin: block.durationMin,
        note: block.note,
        done: block.done,
      },
    });
  }

  function save(input: BlockInput) {
    const editing = dialog?.editing;
    setDialog(null);
    run(() => (editing ? updateBlock(editing.id, input) : addBlock(date, input)));
  }

  function remove() {
    const editing = dialog?.editing;
    setDialog(null);
    if (editing) run(() => deleteBlock(editing.id), { type: "delete", id: editing.id });
  }

  const planned = view.blocks.reduce((sum, b) => sum + b.durationMin, 0);
  const doneMin = view.blocks.filter((b) => b.done).reduce((sum, b) => sum + b.durationMin, 0);

  return (
    <section className="grid gap-4">
      <div className="grid gap-3">
        {showDate && <h2 className="text-lg font-semibold">{formatLong(date)}</h2>}
        <DayTypePicker
          className="w-full"
          value={view.dayType}
          onChange={(t) => run(() => setDayType(date, t), { type: "dayType", dayType: t })}
        />
        <div className="flex items-center gap-1">
          <p className="flex-1 text-sm text-muted-foreground">
            {view.blocks.length === 0
              ? "Nothing planned"
              : `${formatDuration(doneMin)} of ${formatDuration(planned)} done`}
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Undo last change"
            disabled={undoStack.length === 0 || pending}
            onClick={undo}
          >
            <Undo2 className="size-5" />
          </Button>
          <Button
            variant={reorder ? "secondary" : "ghost"}
            size="icon"
            aria-label="Reorder blocks"
            aria-pressed={reorder}
            disabled={view.blocks.length < 2}
            onClick={() => setReorder((r) => !r)}
          >
            <ArrowUpDown className="size-5" />
          </Button>
          <Button size="icon" aria-label="Add block" onClick={openNew}>
            <Plus className="size-5" />
          </Button>
        </div>
      </div>

      {view.blocks.length > 0 && (
        <ul className="grid gap-2">
          {view.blocks.map((block, i) => (
            <BlockRow
              key={block.id}
              block={block}
              subjects={subjects}
              reorder={reorder}
              isFirst={i === 0}
              isLast={i === view.blocks.length - 1}
              onToggle={(done) => run(() => setBlockDone(block.id, done), { type: "done", id: block.id, done })}
              onEdit={() => openEdit(block)}
              onMove={(direction) => run(() => moveBlock(block.id, direction))}
            />
          ))}
        </ul>
      )}

      <BlockDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        initial={dialog?.initial ?? EMPTY_INPUT}
        editing={dialog?.editing ?? null}
        subjects={subjects}
        onSave={save}
        onDelete={remove}
      />
    </section>
  );
}

const EMPTY_INPUT: BlockInput = {
  startTime: "09:00",
  kind: "break",
  subjectId: null,
  durationMin: 30,
  note: null,
  done: false,
};

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import type { Block, DayType } from "@/db/schema";
import { addMinutesToTime } from "@/lib/dates";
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

/** One day's blocks and every change you can make to them, with undo. */
export function useDay(data: DayViewData) {
  const { date, subjects } = data;
  const [view, applyOptimistic] = useOptimistic<View, Optimistic>(
    { dayType: data.type, blocks: data.blocks },
    reduce,
  );
  const [pending, startTransition] = useTransition();
  const [undoStack, setUndoStack] = useState<DaySnapshot[]>([]);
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

  return {
    dayType: view.dayType,
    blocks: view.blocks,
    planned: view.blocks.reduce((sum, b) => sum + b.durationMin, 0),
    doneMin: view.blocks.filter((b) => b.done).reduce((sum, b) => sum + b.durationMin, 0),
    canUndo: undoStack.length > 0 && !pending,
    undo,
    openNew,
    openEdit,
    toggle: (id: number, done: boolean) => run(() => setBlockDone(id, done), { type: "done", id, done }),
    move: (id: number, direction: "up" | "down") => run(() => moveBlock(id, direction)),
    changeType: (dayType: DayType) => run(() => setDayType(date, dayType), { type: "dayType", dayType }),
    /** Spread on <BlockDialog>. */
    dialogProps: {
      open: dialog !== null,
      onOpenChange: (open: boolean) => {
        if (!open) setDialog(null);
      },
      initial: dialog?.initial ?? EMPTY_INPUT,
      editing: dialog?.editing ?? null,
      subjects,
      onSave: save,
      onDelete: remove,
    },
  };
}

const EMPTY_INPUT: BlockInput = {
  startTime: "09:00",
  kind: "break",
  subjectId: null,
  durationMin: 30,
  note: null,
  done: false,
};

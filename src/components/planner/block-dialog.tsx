"use client";

import { useState } from "react";
import type { ActivityKind, Block } from "@/db/schema";
import { ACTIVITIES, OTHER_KINDS } from "@/lib/activities";
import type { BlockInput } from "@/server/planner-actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SubjectOption } from "./types";

const DURATION_PRESETS = [20, 30, 45, 60, 90, 120];

/** Select values: "subject:<id>" or an activity kind. */
function toActivityValue(kind: ActivityKind, subjectId: number | null) {
  return kind === "subject" ? `subject:${subjectId}` : kind;
}

function fromActivityValue(value: string): { kind: ActivityKind; subjectId: number | null } {
  if (value.startsWith("subject:")) return { kind: "subject", subjectId: Number(value.slice(8)) };
  return { kind: value as ActivityKind, subjectId: null };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Block being edited, or the defaults for a new block. */
  initial: BlockInput;
  editing: Block | null;
  subjects: SubjectOption[];
  onSave: (input: BlockInput) => void;
  onDelete: () => void;
};

export function BlockDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {/* Remount the form each time it opens so it starts from `initial`. */}
        {props.open && <BlockForm {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function BlockForm({ initial, editing, subjects, onSave, onDelete, onOpenChange }: Props) {
  const [form, setForm] = useState(initial);
  const set = <K extends keyof BlockInput>(key: K, value: BlockInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
    >
      <DialogHeader>
        <DialogTitle>{editing ? "Edit block" : "Add block"}</DialogTitle>
        <DialogDescription className="sr-only">Time, activity and duration of the block.</DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label htmlFor="block-start">Start</Label>
          <Input
            id="block-start"
            type="time"
            required
            value={form.startTime}
            onChange={(e) => set("startTime", e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="block-duration">Minutes</Label>
          <Input
            id="block-duration"
            type="number"
            inputMode="numeric"
            min={5}
            max={720}
            step={5}
            required
            value={Number.isNaN(form.durationMin) ? "" : form.durationMin}
            onChange={(e) => set("durationMin", e.target.valueAsNumber)}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {DURATION_PRESETS.map((m) => (
          <Button
            key={m}
            type="button"
            size="sm"
            variant={form.durationMin === m ? "default" : "outline"}
            onClick={() => set("durationMin", m)}
          >
            {m}
          </Button>
        ))}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="block-activity">Activity</Label>
        <Select
          value={toActivityValue(form.kind, form.subjectId)}
          onValueChange={(v) => setForm((f) => ({ ...f, ...fromActivityValue(v) }))}
        >
          <SelectTrigger id="block-activity" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={`subject:${s.id}`}>
                <ColorDot color={s.color} />
                {s.name}
              </SelectItem>
            ))}
            {OTHER_KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                <ColorDot color={ACTIVITIES[k].color} />
                {ACTIVITIES[k].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="block-note">Note</Label>
        <Textarea
          id="block-note"
          rows={2}
          value={form.note ?? ""}
          onChange={(e) => set("note", e.target.value)}
        />
      </div>

      <label className="flex min-h-11 items-center gap-3">
        <Checkbox checked={form.done} onCheckedChange={(v) => set("done", v === true)} />
        <span className="text-sm font-medium">Done</span>
      </label>

      <DialogFooter className="gap-2 sm:justify-between">
        {editing ? (
          <Button type="button" variant="destructive" onClick={onDelete}>
            Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1">
            Save
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

function ColorDot({ color }: { color: string }) {
  return <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: color }} />;
}

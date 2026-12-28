"use client";

import { useState } from "react";
import { Plus, Repeat, Trash2 } from "lucide-react";
import type { ActivityKind, Habit } from "@/db/schema";
import { daysText } from "@/lib/dates";
import { HABIT_KINDS, habitDays, habitKindLabel } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { addHabit, deleteHabit, updateHabit, type HabitInput } from "@/server/habit-actions";
import { ActivityIcon } from "@/components/planner/activity-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BUTTON, CONTROL, EditRow, Field, useAction, WeekdayPicker } from "./parts";

const BY_HAND = "none";

export function HabitsEditor({ habits }: { habits: Habit[] }) {
  const [name, setName] = useState("");
  const [pending, run] = useAction();

  return (
    <>
      <ul>
        {habits.map((h) => (
          <HabitRow key={h.id} habit={h} />
        ))}
      </ul>
      <form
        className="flex gap-2 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addHabit(name), () => setName(""));
        }}
      >
        <Input
          className={CONTROL}
          aria-label="New habit"
          placeholder="New habit"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Button type="submit" variant="outline" className={BUTTON} disabled={pending}>
          <Plus aria-hidden />
          Add habit
        </Button>
      </form>
    </>
  );
}

function HabitRow({ habit }: { habit: Habit }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<HabitInput | null>(null);
  const [pending, run] = useAction();
  const saved: HabitInput = { name: habit.name, kind: habit.kind, weekdays: habitDays(habit) };
  const value = draft ?? saved;
  const days = value.weekdays ?? [];
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  const update = (patch: Partial<HabitInput>) => setDraft({ ...value, ...patch });

  return (
    <EditRow
      icon={habit.kind ? <ActivityIcon kind={habit.kind} /> : <Repeat aria-hidden />}
      title={habit.name}
      detail={dirty && !open ? "Changes not saved" : `Due ${daysText(habitDays(habit))}`}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateHabit(habit.id, value), () => setDraft(null));
        }}
      >
        <div className="grid gap-x-2 gap-y-4 @md:grid-cols-2">
          <Field label="Name">
            <Input
              className={cn(CONTROL, "text-field-ink")}
              value={value.name}
              onChange={(e) => update({ name: e.target.value })}
              required
            />
          </Field>
          <Field label="Ticked by">
            <Select
              value={value.kind ?? BY_HAND}
              onValueChange={(v) => update({ kind: v === BY_HAND ? null : (v as ActivityKind) })}
            >
              <SelectTrigger aria-label="Ticked by" className={cn(CONTROL, "w-full text-field-ink")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={BY_HAND}>Only me</SelectItem>
                {HABIT_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {habitKindLabel(k)} blocks
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        {value.kind && (
          <p className="text-[14px] text-field-muted">
            Finishing one of these blocks ticks the habit. You can still tick it yourself. Rest days don’t break the
            streak.
          </p>
        )}
        <WeekdayPicker
          value={days}
          onToggle={(day) =>
            update({ weekdays: days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort() })
          }
        />
        {dirty && (
          <Button type="submit" className={cn(BUTTON, "justify-self-start")} disabled={pending}>
            Save habit
          </Button>
        )}
      </form>

      <Dialog>
        <DialogTrigger asChild>
          <Button variant="ghost" className={cn(BUTTON, "-ml-3 justify-self-start text-field-muted")} disabled={pending}>
            <Trash2 aria-hidden />
            Delete habit
          </Button>
        </DialogTrigger>
        <DialogContent showCloseButton={false}>
          <DialogHeader className="text-left">
            <DialogTitle className="leading-snug break-words">Delete {habit.name}?</DialogTitle>
            <DialogDescription className="text-[15px]">Its streak and history are deleted too.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className={BUTTON}>
                Cancel
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" className={BUTTON} onClick={() => run(() => deleteHabit(habit.id))}>
                Delete habit
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </EditRow>
  );
}

"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { SHEET_ICON } from "@las-vejas/field/sheet";
import { toast } from "sonner";
import { BUTTON, CONTROL, Field, useAction } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDayMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { checkTotals, findByName, parseNumber, type ScannedWorkout, type WorkoutInput, type WorkoutTotals } from "@/lib/workouts";
import { saveWorkout } from "@/server/gym-actions";
import type { GymWorkout } from "@/server/gym-queries";

/** Numbers stay text while you type, so "37," isn't lost on the way to "37,5". */
type DraftSet = { key: string; weight: string; reps: string };
type DraftExercise = { key: string; name: string; equipment: string; sets: DraftSet[] };

export type Draft = {
  /** A workout's id, or "new" for `newName`. */
  workout: string;
  newName: string | null;
  date: string;
  /** Whether the date is a guess, because the screenshots didn't show it. */
  dateGuessed: boolean;
  startTime: string;
  duration: string;
  exercises: DraftExercise[];
  /** What the screenshots say it adds up to. Null when entered by hand. */
  totals: WorkoutTotals | null;
};

let lastKey = 0;
const newKey = () => `k${++lastKey}`;
const newSet = (weight = "", reps = ""): DraftSet => ({ key: newKey(), weight, reps });
const text = (n: number | null) => (n === null ? "" : String(n));

export function draftFromScan(
  scan: ScannedWorkout,
  workouts: GymWorkout[],
  fallbackId: number | null,
  today: string,
): Draft {
  const match = findByName(workouts, scan.name);
  const newName = match ? null : scan.name?.trim() || (fallbackId === null ? "Workout" : null);
  return {
    workout: match ? String(match.id) : newName ? "new" : String(fallbackId),
    newName,
    date: scan.date ?? today,
    dateGuessed: scan.date === null,
    startTime: scan.startTime ?? "",
    duration: text(scan.durationMin),
    exercises: scan.exercises.map((e) => ({
      key: newKey(),
      name: e.name,
      equipment: e.equipment ?? "",
      sets: e.sets.map((s) => newSet(text(s.weightKg), text(s.reps))),
    })),
    totals: scan.totals,
  };
}

/** Starts from the preset, to change what went differently. */
export function draftFromWorkout(workout: GymWorkout, today: string): Draft {
  return {
    workout: String(workout.id),
    newName: null,
    date: today,
    dateGuessed: false,
    startTime: "",
    duration: "",
    exercises: workout.exercises.map((e) => ({
      key: newKey(),
      name: e.name,
      equipment: e.equipment ?? "",
      sets: Array.from({ length: e.sets }, () => newSet(text(e.weightKg), text(e.reps))),
    })),
    totals: null,
  };
}

/** Empty and unreadable numbers are both NaN: every set needs a weight, and 0 is bodyweight. */
const toNumber = (value: string) => parseNumber(value) ?? NaN;

const parseExercises = (list: DraftExercise[]) =>
  list.map((e) => ({
    name: e.name,
    equipment: e.equipment || null,
    sets: e.sets.map((s) => ({ weightKg: toNumber(s.weight), reps: toNumber(s.reps) })),
  }));

/** Check and correct a workout before it is saved. */
export function WorkoutReview({
  initial,
  workouts,
  today,
  onClose,
}: {
  initial: Draft;
  workouts: GymWorkout[];
  today: string;
  onClose: (saved: boolean) => void;
}) {
  const [draft, setDraft] = useState(initial);
  /** The workout and date that turned out to be saved already. */
  const [taken, setTaken] = useState<string | null>(null);
  const [pending, run] = useAction();

  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const setExercise = (key: string, change: (e: DraftExercise) => DraftExercise) =>
    setDraft((d) => ({ ...d, exercises: d.exercises.map((e) => (e.key === key ? change(e) : e)) }));
  const setSet = (exercise: string, key: string, change: Partial<DraftSet>) =>
    setExercise(exercise, (e) => ({ ...e, sets: e.sets.map((s) => (s.key === key ? { ...s, ...change } : s)) }));

  const exercises = parseExercises(draft.exercises);
  const complete = exercises.every((e) => e.sets.every((s) => !Number.isNaN(s.weightKg) && !Number.isNaN(s.reps)));
  const problems = draft.totals && complete ? checkTotals(exercises, draft.totals) : [];
  const checked = draft.totals && Object.values(draft.totals).some((t) => t !== null);

  const slot = `${draft.workout} ${draft.date}`;
  const replacing = taken === slot;

  function save() {
    if (!complete) {
      toast.error("Fill in every weight and rep. Use 0 kg for bodyweight");
      return;
    }
    const input: WorkoutInput = {
      workout: draft.workout === "new" ? { name: draft.newName ?? "" } : { id: Number(draft.workout) },
      date: draft.date,
      startTime: draft.startTime || null,
      durationMin: draft.duration ? Number(draft.duration) : null,
      exercises,
    };
    run(async () => {
      const result = await saveWorkout(input, replacing);
      if (!result.ok) return result;
      if (result.data.sessionId === null) {
        setTaken(slot);
      } else {
        toast.success(result.data.tickedBlock ? "Saved, and ticked off in your plan" : "Workout saved");
        onClose(true);
      }
      return { ok: true, data: undefined };
    });
  }

  return (
    <form
      className="@container"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {checked && (
        <p
          role="status"
          className={cn(
            "mb-5 rounded-field-control bg-field-sunk px-3.5 py-3 text-[15px]",
            !complete || problems.length > 0 ? "font-[550]" : "text-field-muted",
          )}
        >
          {!complete
            ? "Some numbers couldn't be read. Fill in the empty fields."
            : problems.length > 0
              ? `Doesn't match Bevel's totals: ${problems.join(", ")}. A screenshot may be missing, or a number misread.`
              : "The sets add up to Bevel's totals."}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 @xl:grid-cols-4">
        <Field label="Workout">
          <Select value={draft.workout} onValueChange={(workout) => set({ workout })}>
            <SelectTrigger className={cn(CONTROL, "w-full text-field-ink")} aria-label="Workout">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {draft.newName && <SelectItem value="new">{draft.newName} (new)</SelectItem>}
              {workouts.map((w) => (
                <SelectItem key={w.id} value={String(w.id)}>
                  {w.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={draft.dateGuessed ? "Date (not on screenshots)" : "Date"}>
          <Input
            type="date"
            required
            max={today}
            className={cn(CONTROL, "text-field-ink")}
            value={draft.date}
            onChange={(e) => set({ date: e.target.value, dateGuessed: false })}
          />
        </Field>
        <Field label="Start">
          <Input
            type="time"
            className={cn(CONTROL, "text-field-ink")}
            value={draft.startTime}
            onChange={(e) => set({ startTime: e.target.value })}
          />
        </Field>
        <Field label="Minutes">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            className={cn(CONTROL, "text-field-ink")}
            value={draft.duration}
            onChange={(e) => set({ duration: e.target.value })}
          />
        </Field>
      </div>

      <ul className="mt-3">
        {draft.exercises.map((e, index) => {
          const label = e.name || `Exercise ${index + 1}`;
          return (
            <li key={e.key} className="border-b border-field-line py-5">
              <div className="flex items-end gap-2">
                <Field label="Exercise" className="flex-[3]">
                  <Input
                    required
                    className={cn(CONTROL, "font-[550] text-field-ink")}
                    value={e.name}
                    onChange={(ev) => setExercise(e.key, (x) => ({ ...x, name: ev.target.value }))}
                  />
                </Field>
                <Field label="Equipment" className="flex-[2]">
                  <Input
                    className={cn(CONTROL, "text-field-ink")}
                    value={e.equipment}
                    onChange={(ev) => setExercise(e.key, (x) => ({ ...x, equipment: ev.target.value }))}
                  />
                </Field>
                <button
                  type="button"
                  className={cn(SHEET_ICON, "text-field-muted")}
                  aria-label={`Remove ${label}`}
                  onClick={() => set({ exercises: draft.exercises.filter((x) => x.key !== e.key) })}
                >
                  <X aria-hidden />
                </button>
              </div>

              <div className="mt-3 grid max-w-md grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2">
                <span className="text-[14px] text-field-muted">Set</span>
                <span className="text-[14px] text-field-muted">kg</span>
                <span className="text-[14px] text-field-muted">Reps</span>
                <span />
                {e.sets.map((s, i) => (
                  <SetFields
                    key={s.key}
                    number={i + 1}
                    label={label}
                    value={s}
                    onChange={(change) => setSet(e.key, s.key, change)}
                    onRemove={
                      e.sets.length > 1
                        ? () => setExercise(e.key, (x) => ({ ...x, sets: x.sets.filter((y) => y.key !== s.key) }))
                        : undefined
                    }
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                className={cn(BUTTON, "mt-1 -ml-3 text-field-muted")}
                onClick={() =>
                  setExercise(e.key, (x) => ({ ...x, sets: [...x.sets, newSet(x.sets.at(-1)?.weight ?? "")] }))
                }
              >
                <Plus aria-hidden />
                Add set
              </Button>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        className={cn(BUTTON, "mt-5")}
        onClick={() =>
          set({ exercises: [...draft.exercises, { key: newKey(), name: "", equipment: "", sets: [newSet()] }] })
        }
      >
        <Plus aria-hidden />
        Add exercise
      </Button>

      {replacing && (
        <p role="alert" className="mt-6 text-[15px] font-[550]">
          This workout is already saved for {formatDayMonth(draft.date)}. Replace it with this one?
        </p>
      )}
      <div className="mt-6 flex gap-2">
        <Button type="button" variant="outline" className={BUTTON} disabled={pending} onClick={() => onClose(false)}>
          Cancel
        </Button>
        <Button type="submit" className={BUTTON} disabled={pending || draft.exercises.length === 0}>
          {replacing ? "Replace" : "Save workout"}
        </Button>
      </div>
    </form>
  );
}

function SetFields({
  number,
  label,
  value,
  onChange,
  onRemove,
}: {
  number: number;
  label: string;
  value: DraftSet;
  onChange: (change: Partial<DraftSet>) => void;
  onRemove?: () => void;
}) {
  return (
    <>
      <span className="text-[15px] text-field-muted">{number}</span>
      <Input
        inputMode="decimal"
        className={CONTROL}
        aria-label={`${label}, set ${number}, kg (0 for bodyweight)`}
        aria-invalid={Number.isNaN(toNumber(value.weight)) || undefined}
        value={value.weight}
        onChange={(e) => onChange({ weight: e.target.value })}
      />
      <Input
        inputMode="numeric"
        className={CONTROL}
        aria-label={`${label}, set ${number}, reps`}
        aria-invalid={Number.isNaN(toNumber(value.reps)) || undefined}
        value={value.reps}
        onChange={(e) => onChange({ reps: e.target.value })}
      />
      {onRemove ? (
        <button
          type="button"
          className={cn(SHEET_ICON, "text-field-muted")}
          aria-label={`Remove set ${number} of ${label}`}
          onClick={onRemove}
        >
          <X aria-hidden />
        </button>
      ) : (
        <span />
      )}
    </>
  );
}

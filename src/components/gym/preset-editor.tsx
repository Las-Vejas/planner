"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { SHEET_ICON } from "@las-vejas/field/sheet";
import { BUTTON, CONTROL, Field, useAction } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { parseNumber } from "@/lib/workouts";
import { savePreset } from "@/server/gym-actions";
import type { GymWorkout } from "@/server/gym-queries";

type Row = { key: number; name: string; equipment: string; sets: string; reps: string; weight: string };

const INPUT = cn(CONTROL, "text-field-ink");

/** Changes which exercises are in a preset workout, with their sets, reps and weight. */
export function PresetEditor({ workout, onClose }: { workout: GymWorkout; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>(() =>
    workout.exercises.map((e) => ({
      key: e.id,
      name: e.name,
      equipment: e.equipment ?? "",
      sets: String(e.sets),
      reps: String(e.reps),
      weight: e.weightKg === null ? "" : String(e.weightKg),
    })),
  );
  const [pending, run] = useAction();
  const change = (key: number, value: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...value } : r)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            savePreset(
              workout.id,
              rows.map((r) => ({
                name: r.name,
                equipment: r.equipment || null,
                sets: Number(r.sets),
                reps: Number(r.reps),
                weightKg: parseNumber(r.weight),
              })),
            ),
          onClose,
        );
      }}
    >
      <ul>
        {rows.map((r, i) => {
          const label = r.name || `Exercise ${i + 1}`;
          return (
            <li key={r.key} className="border-b border-field-line py-5 first:pt-1">
              <div className="flex items-end gap-2">
                <Field label="Exercise" className="flex-[3]">
                  <Input
                    required
                    className={cn(INPUT, "font-[550]")}
                    value={r.name}
                    onChange={(e) => change(r.key, { name: e.target.value })}
                  />
                </Field>
                <Field label="Equipment" className="flex-[2]">
                  <Input
                    className={INPUT}
                    value={r.equipment}
                    onChange={(e) => change(r.key, { equipment: e.target.value })}
                  />
                </Field>
                <button
                  type="button"
                  className={cn(SHEET_ICON, "text-field-muted")}
                  aria-label={`Remove ${label}`}
                  onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                >
                  <X aria-hidden />
                </button>
              </div>
              <div className="mt-3 grid max-w-md grid-cols-3 gap-2 pr-[52px]">
                <Field label="Sets">
                  <Input
                    required
                    inputMode="numeric"
                    className={INPUT}
                    value={r.sets}
                    onChange={(e) => change(r.key, { sets: e.target.value })}
                  />
                </Field>
                <Field label="Reps">
                  <Input
                    required
                    inputMode="numeric"
                    className={INPUT}
                    value={r.reps}
                    onChange={(e) => change(r.key, { reps: e.target.value })}
                  />
                </Field>
                <Field label="kg">
                  <Input
                    inputMode="decimal"
                    className={INPUT}
                    value={r.weight}
                    onChange={(e) => change(r.key, { weight: e.target.value })}
                  />
                </Field>
              </div>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        className={cn(BUTTON, "mt-5")}
        onClick={() =>
          setRows((list) => [
            ...list,
            {
              key: Math.max(0, ...list.map((r) => r.key)) + 1,
              name: "",
              equipment: "",
              sets: "3",
              reps: "12",
              weight: "",
            },
          ])
        }
      >
        <Plus aria-hidden />
        Add exercise
      </Button>
      <div className="mt-6 flex gap-2">
        <Button type="button" variant="outline" className={BUTTON} disabled={pending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className={BUTTON} disabled={pending || rows.length === 0}>
          Save
        </Button>
      </div>
    </form>
  );
}

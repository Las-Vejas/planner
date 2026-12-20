"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { DayType } from "@/db/schema";
import { ACTIVITIES, OTHER_KINDS } from "@/lib/activities";
import type { TemplateBlockInput } from "@/lib/plan-generator";
import { cn } from "@/lib/utils";
import { saveTemplate } from "@/server/settings-actions";
import { DayTypePicker } from "@/components/planner/day-type-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

/** Select values: "slot:1", "slot:2" or an activity kind. */
function toValue(b: TemplateBlockInput) {
  return b.kind === "subject" ? `slot:${b.subjectSlot ?? 1}` : b.kind;
}

function fromValue(value: string): Pick<TemplateBlockInput, "kind" | "subjectSlot"> {
  if (value.startsWith("slot:")) return { kind: "subject", subjectSlot: Number(value.slice(5)) };
  return { kind: value as TemplateBlockInput["kind"], subjectSlot: null };
}

export function TemplateEditor({ templates }: { templates: Record<DayType, TemplateBlockInput[]> }) {
  const [dayType, setDayType] = useState<DayType>("study");
  return (
    <div className="grid gap-4">
      <DayTypePicker className="w-full" value={dayType} onChange={setDayType} />
      <TemplateForm key={`${dayType}-${JSON.stringify(templates[dayType])}`} dayType={dayType} initial={templates[dayType]} />
    </div>
  );
}

function TemplateForm({ dayType, initial }: { dayType: DayType; initial: TemplateBlockInput[] }) {
  const [rows, setRows] = useState(initial);
  const [pending, startTransition] = useTransition();
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);

  const update = (i: number, patch: Partial<TemplateBlockInput>) =>
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  function toggleWeekday(i: number, day: number) {
    const current = rows[i].weekdays?.length ? rows[i].weekdays! : ALL_DAYS;
    const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort();
    update(i, { weekdays: next.length === 7 ? null : next });
  }

  function save() {
    startTransition(async () => {
      const result = await saveTemplate(dayType, rows);
      if (result.ok) toast.success("Template saved");
      else toast.error(result.error);
    });
  }

  return (
    <div className="grid gap-3">
      {rows.map((row, i) => {
        const days = row.weekdays?.length ? row.weekdays : ALL_DAYS;
        return (
          <div key={i} className="grid gap-2 rounded-xl border bg-card p-3">
            <div className="flex gap-2">
              <Input
                type="time"
                aria-label="Start time"
                className="w-28 shrink-0"
                value={row.startTime}
                onChange={(e) => update(i, { startTime: e.target.value })}
              />
              <Select value={toValue(row)} onValueChange={(v) => update(i, fromValue(v))}>
                <SelectTrigger aria-label="Activity" className="min-w-0 flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="slot:1">Subject 1</SelectItem>
                  <SelectItem value="slot:2">Subject 2</SelectItem>
                  {OTHER_KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {ACTIVITIES[k].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                inputMode="numeric"
                aria-label="Minutes"
                className="w-20 shrink-0"
                min={5}
                max={720}
                step={5}
                value={Number.isNaN(row.durationMin) ? "" : row.durationMin}
                onChange={(e) => update(i, { durationMin: e.target.valueAsNumber })}
              />
              <span className="text-sm text-muted-foreground">min</span>
              <span className="flex-1" />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remove block"
                onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
              >
                <Trash2 className="size-5" />
              </Button>
            </div>
            <div className="grid grid-cols-7 gap-1" role="group" aria-label="Weekdays">
              {WEEKDAYS.map((label, d) => {
                const day = d + 1;
                const on = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleWeekday(i, day)}
                    className={cn(
                      "min-h-11 rounded-md border text-sm font-medium text-muted-foreground",
                      on && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() =>
            setRows((r) => [...r, { startTime: "12:00", kind: "break", subjectSlot: null, durationMin: 30, weekdays: null }])
          }
        >
          <Plus className="size-4" />
          Add block
        </Button>
        <Button className="flex-1" disabled={!dirty || pending} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

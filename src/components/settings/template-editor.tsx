"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { DayType } from "@/db/schema";
import { ACTIVITIES, OTHER_KINDS } from "@/lib/activities";
import { formatDuration } from "@/lib/dates";
import type { TemplateBlockInput } from "@/lib/plan-generator";
import { cn } from "@/lib/utils";
import { saveTemplate } from "@/server/settings-actions";
import { ActivityIcon } from "@/components/planner/activity-icon";
import { DayTypePicker } from "@/components/planner/day-type-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BUTTON, CONTROL, EditRow, Field, useAction } from "./parts";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

/** Select values: "slot:1", "slot:2" or an activity kind. */
function toValue(b: TemplateBlockInput) {
  return b.kind === "subject" ? `slot:${b.subjectSlot ?? 1}` : b.kind;
}

function fromValue(value: string): Pick<TemplateBlockInput, "kind" | "subjectSlot"> {
  if (value.startsWith("slot:")) return { kind: "subject", subjectSlot: Number(value.slice(5)) };
  return { kind: value as TemplateBlockInput["kind"], subjectSlot: null };
}

function blockLabel(b: TemplateBlockInput) {
  return b.kind === "subject" ? `Subject ${b.subjectSlot ?? 1}` : ACTIVITIES[b.kind].label;
}

const blockDays = (b: TemplateBlockInput) => (b.weekdays?.length ? b.weekdays : ALL_DAYS);

function daysText(days: number[]) {
  const key = days.join("");
  if (key === "1234567") return "every day";
  if (key === "12345") return "Monday to Friday";
  if (key === "67") return "weekends";
  return days.map((d) => WEEKDAYS[d - 1].slice(0, 3)).join(", ");
}

export function TemplateEditor({ templates }: { templates: Record<DayType, TemplateBlockInput[]> }) {
  const [dayType, setDayType] = useState<DayType>("study");
  // Kept per kind of day, so looking at another one loses nothing.
  const [drafts, setDrafts] = useState<Partial<Record<DayType, TemplateBlockInput[]>>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [pending, run] = useAction();

  const saved = templates[dayType];
  const rows = drafts[dayType] ?? saved;
  const dirty = JSON.stringify(rows) !== JSON.stringify(saved);
  const setRows = (next: TemplateBlockInput[] | undefined) => setDrafts((d) => ({ ...d, [dayType]: next }));

  const update = (i: number, patch: Partial<TemplateBlockInput>) =>
    setRows(rows.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  function toggleWeekday(i: number, day: number) {
    const current = blockDays(rows[i]);
    const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort();
    update(i, { weekdays: next.length === 7 ? null : next });
  }

  function save() {
    run(
      () => saveTemplate(dayType, rows),
      () => {
        toast.success("Template saved");
        setRows(undefined);
        setOpen(null);
      },
    );
  }

  return (
    <>
      <DayTypePicker
        className="mb-1.5 w-full"
        value={dayType}
        disabled={pending}
        onChange={(type) => {
          setDayType(type);
          setOpen(null);
        }}
      />
      {rows.length === 0 && <p className="py-5 text-[15px] text-field-muted">No blocks yet.</p>}
      <ul>
        {rows.map((row, i) => (
          <EditRow
            key={i}
            icon={<ActivityIcon kind={row.kind} />}
            title={blockLabel(row)}
            detail={`${row.durationMin > 0 ? formatDuration(row.durationMin) : "No length yet"}, ${daysText(blockDays(row))}`}
            end={<time className="text-[15px] font-medium">{row.startTime}</time>}
            open={open === i}
            onToggle={() => setOpen(open === i ? null : i)}
          >
            <div className="grid grid-cols-2 gap-x-2 gap-y-4 @md:grid-cols-[minmax(0,1fr)_8rem_7rem]">
              <Field label="Activity" className="@max-md:col-span-2">
                <Select value={toValue(row)} onValueChange={(v) => update(i, fromValue(v))}>
                  <SelectTrigger aria-label="Activity" className={cn(CONTROL, "w-full text-field-ink")}>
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
              </Field>
              <Field label="Starts at">
                <Input
                  type="time"
                  className={cn(CONTROL, "text-field-ink")}
                  value={row.startTime}
                  onChange={(e) => update(i, { startTime: e.target.value })}
                />
              </Field>
              <Field label="Minutes">
                <Input
                  type="number"
                  inputMode="numeric"
                  className={cn(CONTROL, "text-field-ink")}
                  min={5}
                  max={720}
                  step={5}
                  value={Number.isNaN(row.durationMin) ? "" : row.durationMin}
                  onChange={(e) => update(i, { durationMin: e.target.valueAsNumber })}
                />
              </Field>
            </div>
            <div className="grid grid-cols-7 gap-1" role="group" aria-label="Weekdays">
              {WEEKDAYS.map((label, d) => {
                const on = blockDays(row).includes(d + 1);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-label={label}
                    aria-pressed={on}
                    onClick={() => toggleWeekday(i, d + 1)}
                    className={cn(
                      "min-h-11 rounded-field-small border border-field-line text-[15px] text-field-muted",
                      on && "border-field-accent bg-field-accent/20 font-[550] text-field-ink",
                    )}
                  >
                    {label[0]}
                  </button>
                );
              })}
            </div>
            <Button
              variant="ghost"
              className={cn(BUTTON, "-ml-3 justify-self-start text-field-muted")}
              onClick={() => {
                setRows(rows.filter((_, j) => j !== i));
                setOpen(null);
              }}
            >
              <Trash2 aria-hidden />
              Remove block
            </Button>
          </EditRow>
        ))}
      </ul>

      <div className="flex gap-2 pt-4">
        <Button
          variant="outline"
          className={BUTTON}
          onClick={() => {
            setRows([...rows, { startTime: "12:00", kind: "break", subjectSlot: null, durationMin: 30, weekdays: null }]);
            setOpen(rows.length);
          }}
        >
          <Plus aria-hidden />
          Add block
        </Button>
        {dirty && (
          <Button className={BUTTON} disabled={pending} onClick={save}>
            Save template
          </Button>
        )}
      </div>
    </>
  );
}

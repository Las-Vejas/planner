"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { DayType } from "@/db/schema";
import { addDays, formatDayMonth, formatWeekdayShort, todayLocal } from "@/lib/dates";
import { generatePlan, previewPlan, type PlanPreviewDay } from "@/server/planner-actions";
import { sheetButton } from "@/components/sheet/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DayTypePicker } from "./day-type-picker";

export function GenerateDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className={sheetButton({ main: true })}>
          <Sparkles aria-hidden />
          Generate
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] flex-col">
        {open && <GenerateForm onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function GenerateForm({ onDone }: { onDone: () => void }) {
  const [from, setFrom] = useState(() => todayLocal());
  const [to, setTo] = useState(() => addDays(todayLocal(), 6));
  const [preview, setPreview] = useState<PlanPreviewDay[] | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [pending, startTransition] = useTransition();

  function loadPreview() {
    startTransition(async () => {
      const result = await previewPlan(from, to);
      if (result.ok) setPreview(result.data);
      else toast.error(result.error);
    });
  }

  function setType(date: string, type: DayType) {
    setPreview((days) => days?.map((d) => (d.date === date ? { ...d, type } : d)) ?? null);
  }

  function generate() {
    if (!preview) return;
    startTransition(async () => {
      const result = await generatePlan({
        days: preview.map(({ date, type }) => ({ date, type })),
        overwrite,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const { generated, skipped } = result.data;
      toast.success(
        `Planned ${generated} day${generated === 1 ? "" : "s"}` +
          (skipped ? `, kept ${skipped} already planned` : ""),
      );
      onDone();
    });
  }

  const plannedCount = preview?.filter((d) => d.blockCount > 0).length ?? 0;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Generate plan</DialogTitle>
        <DialogDescription>Fill a date range from your day templates.</DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label htmlFor="gen-from">From</Label>
          <Input
            id="gen-from"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPreview(null);
            }}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="gen-to">To</Label>
          <Input
            id="gen-to"
            type="date"
            value={to}
            min={from}
            onChange={(e) => {
              setTo(e.target.value);
              setPreview(null);
            }}
          />
        </div>
      </div>

      {preview ? (
        <>
          <ul className="-mx-6 grid min-h-0 flex-1 gap-1 overflow-y-auto px-6">
            {preview.map((d) => (
              <li key={d.date} className="flex items-center gap-3">
                <div className="w-20 shrink-0 text-sm">
                  <div className="font-medium">{formatWeekdayShort(d.date)}</div>
                  <div className="text-muted-foreground">{formatDayMonth(d.date)}</div>
                </div>
                <DayTypePicker
                  className="flex-1"
                  value={d.type}
                  onChange={(t) => setType(d.date, t)}
                  disabled={d.blockCount > 0 && !overwrite}
                />
              </li>
            ))}
          </ul>
          {plannedCount > 0 && (
            <label className="flex min-h-11 items-center gap-3">
              <Checkbox checked={overwrite} onCheckedChange={(v) => setOverwrite(v === true)} />
              <span className="text-sm">
                Replace {plannedCount} {plannedCount === 1 ? "day that already has" : "days that already have"} blocks
              </span>
            </label>
          )}
        </>
      ) : null}

      <DialogFooter>
        {preview ? (
          <Button onClick={generate} disabled={pending}>
            {pending ? "Generating…" : "Generate"}
          </Button>
        ) : (
          <Button onClick={loadPreview} disabled={pending || !from || !to}>
            {pending ? "Loading…" : "Next"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

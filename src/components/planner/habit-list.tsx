"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Flame, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { daysText, formatDayMonth, formatLong, formatWeekdayShort } from "@/lib/dates";
import { habitDays } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { setHabitDone } from "@/server/habit-actions";
import type { HabitDay } from "@/server/habit-queries";
import { ActivityIcon } from "./activity-icon";

type Toggle = { id: number; date: string; done: boolean };

/** Today's habits: tick when done, tap for the last 7 days. */
export function HabitList({ habits, today }: { habits: HabitDay[]; today: string }) {
  const [view, applyToggle] = useOptimistic(habits, (state, t: Toggle) =>
    state.map((h) =>
      h.id === t.id ? { ...h, week: h.week.map((d) => (d.date === t.date ? { ...d, done: t.done } : d)) } : h,
    ),
  );
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState<number | null>(null);

  function toggle(id: number, date: string, done: boolean) {
    startTransition(async () => {
      applyToggle({ id, date, done });
      const result = await setHabitDone(id, date, done);
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <section className="pt-8">
      <h2 className="mb-1.5 text-[17px] font-[550] tracking-[-0.015em]">Habits</h2>
      {view.length === 0 ? (
        <p className="py-2.5 text-[15px] text-field-muted">
          None yet.{" "}
          <Link href="/settings" className="font-[550] text-field-accent-text underline underline-offset-4">
            Add one in Settings
          </Link>
        </p>
      ) : (
        <ul>
          {view.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              today={today}
              open={open === h.id}
              onOpen={() => setOpen(open === h.id ? null : h.id)}
              onToggle={(date, done) => toggle(h.id, date, done)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function HabitRow({
  habit,
  today,
  open,
  onOpen,
  onToggle,
}: {
  habit: HabitDay;
  today: string;
  open: boolean;
  onOpen: () => void;
  onToggle: (date: string, done: boolean) => void;
}) {
  const { done, auto } = habit.week[habit.week.length - 1];
  const detail = auto ? "Ticked by your plan" : habit.due ? daysText(habitDays(habit)) : "Not due today";
  return (
    <li className="border-b border-field-line last:border-b-0">
      <div className="flex min-h-16 items-center">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3.5 self-stretch py-[9px] text-left [&>svg]:text-field-muted"
          aria-expanded={open}
          onClick={onOpen}
        >
          {habit.kind ? <ActivityIcon kind={habit.kind} /> : <Repeat aria-hidden />}
          <span className="min-w-0 flex-1">
            <b
              className={cn(
                "block truncate text-[16px] leading-[1.4] font-[550]",
                done && "text-field-muted line-through",
              )}
            >
              {habit.name}
            </b>
            <small className="block truncate text-[14px] leading-[1.4] text-field-muted first-letter:uppercase">
              {detail}
            </small>
          </span>
          {habit.current > 0 && (
            <span className="flex items-center gap-1 text-[15px] font-medium">
              <Flame aria-hidden className="size-4 text-field-muted" />
              {habit.current}
              <span className="sr-only"> in a row</span>
            </span>
          )}
        </button>
        <label className={cn("flex size-11 items-center justify-end", !auto && "cursor-pointer")}>
          <Checkbox
            className="[&_svg]:size-[18px]"
            checked={done}
            disabled={auto}
            onCheckedChange={(v) => onToggle(today, v === true)}
            aria-label={`Mark ${habit.name} done`}
          />
        </label>
      </div>
      {open && (
        <div className="pt-1 pb-5">
          <p className="mb-2.5 text-[14px] text-field-muted">
            {habit.best > 0 ? `${habit.current} in a row, best ${habit.best}` : "No streak yet"}
          </p>
          <div className="grid grid-cols-7 gap-1" role="group" aria-label="Last 7 days">
            {habit.week.map((d) => (
              <button
                key={d.date}
                type="button"
                aria-label={formatLong(d.date)}
                aria-pressed={d.done}
                disabled={d.auto}
                title={d.auto ? "Ticked by your plan" : formatDayMonth(d.date)}
                onClick={() => onToggle(d.date, !d.done)}
                className={cn(
                  "min-h-12 rounded-field-small border border-field-line text-[13px] leading-tight text-field-muted",
                  d.done && "border-field-accent bg-field-accent/20 font-[550] text-field-ink",
                )}
              >
                {formatWeekdayShort(d.date)}
                <span className="block text-[15px]">{Number(d.date.slice(8))}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}

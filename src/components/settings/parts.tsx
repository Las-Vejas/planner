"use client";

import { useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { WEEKDAYS } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/server/planner-actions";

/** Added to the shared Button, Input and Select. */
export const CONTROL = "rounded-field-control text-[16px] shadow-none md:text-[15px]";
export const BUTTON = "rounded-field-control text-[15px] font-[550] shadow-none";

/** Runs a server action and shows its error, if any. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>, onSuccess?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error);
      // Together with the new data, so the old value never flashes.
      else startTransition(() => onSuccess?.());
    });
  return [pending, run] as const;
}

/** A row that opens to show its form. */
export function EditRow({
  icon,
  title,
  detail,
  end,
  open,
  onToggle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  end?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <li className="border-b border-field-line">
      <button
        type="button"
        className="flex min-h-16 w-full items-center gap-3.5 py-[9px] text-left [&>svg]:text-field-muted"
        aria-expanded={open}
        onClick={onToggle}
      >
        {icon}
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[16px] leading-[1.4] font-[550]">{title}</b>
          <small className="block truncate text-[14px] leading-[1.4] text-field-muted">{detail}</small>
        </span>
        {end}
        <ChevronDown
          aria-hidden
          className={cn("transition-transform duration-field-press", open && "rotate-180")}
        />
      </button>
      {open && <div className="grid gap-5 pt-1 pb-6 md:pl-8">{children}</div>}
    </li>
  );
}

export function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("grid min-w-0 gap-1.5 text-[14px] text-field-muted", className)}>
      {label}
      {children}
    </label>
  );
}

export function WeekdayPicker({ value, onToggle }: { value: number[]; onToggle: (day: number) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1" role="group" aria-label="Weekdays">
      {WEEKDAYS.map((label, d) => {
        const on = value.includes(d + 1);
        return (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-pressed={on}
            onClick={() => onToggle(d + 1)}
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
  );
}

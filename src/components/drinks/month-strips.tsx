"use client";

import { MONTHS } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Field Live's strips on the app's colour, one per month. Tap one to read it. */
export function MonthStrips({
  values,
  picked,
  onPick,
  className,
}: {
  values: number[];
  picked: number | null;
  onPick: (month: number | null) => void;
  className?: string;
}) {
  const most = Math.max(...values, 1);
  return (
    <div role="group" aria-label="Cans a month" className={cn("grid grid-cols-12", className)}>
      {values.map((n, i) => (
        <button
          key={MONTHS[i]}
          type="button"
          aria-pressed={picked === i}
          aria-label={`${MONTHS[i]}, ${n}`}
          onClick={() => onPick(picked === i ? null : i)}
          className="group flex min-w-0 flex-col items-center gap-1.5 px-[1.5px] text-[14px] leading-none font-medium"
        >
          <span className="relative w-full flex-1 overflow-hidden rounded-[5px] bg-white/20 group-aria-pressed:bg-field-on-accent/20">
            <span
              className="absolute inset-x-0 bottom-0 rounded-[5px] bg-linear-to-b from-white to-white/65 transition-[height] duration-field-move ease-field group-aria-pressed:bg-field-on-accent group-aria-pressed:bg-none motion-reduce:transition-none"
              style={{ height: `${(n / most) * 100}%` }}
            />
          </span>
          <span aria-hidden>{MONTHS[i][0]}</span>
        </button>
      ))}
    </div>
  );
}

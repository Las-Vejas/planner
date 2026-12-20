"use client";

import type { DayType } from "@/db/schema";
import { DAY_TYPE_LABELS, DAY_TYPES } from "@/lib/activities";
import { cn } from "@/lib/utils";

export function DayTypePicker({
  value,
  onChange,
  disabled,
  className,
}: {
  value: DayType;
  onChange: (type: DayType) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Day type" className={cn("inline-flex rounded-lg bg-muted p-1", className)}>
      {DAY_TYPES.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          disabled={disabled}
          onClick={() => value !== t && onChange(t)}
          className={cn(
            "min-h-11 flex-1 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors",
            value === t && "bg-background text-foreground shadow-sm",
          )}
        >
          {DAY_TYPE_LABELS[t]}
        </button>
      ))}
    </div>
  );
}

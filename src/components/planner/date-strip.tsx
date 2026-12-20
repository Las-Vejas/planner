"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { DayType } from "@/db/schema";
import { formatMonthShort, formatWeekdayShort } from "@/lib/dates";
import { cn } from "@/lib/utils";

const TYPE_DOT: Record<DayType, string> = {
  study: "bg-foreground",
  light: "bg-amber-500",
  rest: "bg-emerald-500",
};

type Props = {
  dates: string[];
  selected: string;
  today: string;
  /** Saved day types; dates without one have no dot. */
  types: Record<string, DayType>;
};

/** Horizontal, scrollable strip of dates. Tapping one opens that day. */
export function DateStrip({ dates, selected, today, types }: Props) {
  const selectedRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selected]);

  return (
    <nav aria-label="Dates" className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ol className="flex gap-1.5 pb-1">
        {dates.map((date) => {
          const isSelected = date === selected;
          const day = Number(date.slice(8));
          const type = types[date];
          return (
            <li key={date}>
              <Link
                ref={isSelected ? selectedRef : undefined}
                href={`/plan?date=${date}`}
                replace
                scroll={false}
                aria-current={isSelected ? "date" : undefined}
                className={cn(
                  "flex h-[4.5rem] w-12 flex-col items-center justify-center gap-0.5 rounded-xl text-muted-foreground transition-colors hover:bg-accent",
                  date === today && "text-foreground ring-1 ring-border ring-inset",
                  isSelected && "bg-primary text-primary-foreground ring-0 hover:bg-primary",
                )}
              >
                <span className="text-[11px] font-medium uppercase">
                  {day === 1 ? formatMonthShort(date) : formatWeekdayShort(date)}
                </span>
                <span className="text-lg font-semibold tabular-nums">{day}</span>
                <span
                  aria-hidden
                  className={cn("size-1.5 rounded-full", type ? TYPE_DOT[type] : "bg-transparent", isSelected && type === "study" && "bg-primary-foreground")}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

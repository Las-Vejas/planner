"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import type { DayType } from "@/db/schema";
import { diffDays, formatMonthShort, formatWeekdayShort } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { handOver } from "./hand-over";

const TYPE_DOT: Record<DayType, string> = {
  study: "bg-field-ink",
  light: "bg-amber-500",
  rest: "bg-emerald-500",
};

/** Width of one day with its gap, in px. Matches w-12 and gap-1.5. */
const DAY_STEP = 54;

const keptPlace = handOver<{ first: string; x: number; focused: boolean }>();

type Props = {
  dates: string[];
  selected: string;
  today: string;
  /** Saved day types; dates without one have no dot. */
  types: Record<string, DayType>;
};

/** Scrollable strip of dates across the top of the sheet. Tapping one opens that day and glides it to the middle. */
export function DateStrip({ dates, selected, today, types }: Props) {
  const strip = useRef<HTMLElement>(null);
  const selectedLink = useRef<HTMLAnchorElement>(null);
  const first = dates[0];

  useLayoutEffect(() => {
    const nav = strip.current!;
    const list = nav.querySelector("ol")!;
    const link = selectedLink.current!;
    const kept = keptPlace.take();
    nav.scrollLeft = link.offsetLeft + link.offsetWidth / 2 - nav.clientWidth / 2;
    if (kept?.focused) link.focus({ preventScroll: true });
    if (kept) {
      // Glide from where the last day's strip was. Smooth scrolling won't do: a tap on a phone can cancel it.
      const start = kept.x + diffDays(kept.first, first) * DAY_STEP;
      list.style.transition = "none";
      list.style.translate = `${start - list.getBoundingClientRect().x}px`;
      list.getBoundingClientRect();
      list.style.transition = list.style.translate = "";
    }
    return () =>
      keptPlace.leave({ first, x: list.getBoundingClientRect().x, focused: nav.contains(document.activeElement) });
  }, [first]);

  return (
    <nav
      ref={strip}
      aria-label="Dates"
      className="no-scrollbar absolute inset-x-0 top-3 overflow-x-auto overscroll-x-contain"
    >
      <ol className="flex w-max gap-1.5 px-[22px] py-1 transition-[translate] duration-field-move ease-field md:px-6">
        {dates.map((date) => {
          const isSelected = date === selected;
          const day = Number(date.slice(8));
          const type = types[date];
          return (
            <li key={date}>
              <Link
                ref={isSelected ? selectedLink : undefined}
                href={`/plan?date=${date}`}
                replace
                scroll={false}
                transitionTypes={["day"]}
                aria-current={isSelected ? "date" : undefined}
                className={cn(
                  "flex h-[70px] w-12 flex-col items-center justify-center rounded-field-control text-field-muted transition-[color,background-color] duration-field-press",
                  date === today && "text-field-accent-text",
                  isSelected ? "bg-field-accent text-field-on-accent" : "hover:bg-field-sunk",
                )}
              >
                <span className="text-[13px] leading-[1.4]">
                  {date === today ? "Today" : day === 1 ? formatMonthShort(date) : formatWeekdayShort(date)}
                </span>
                <span
                  className={cn(
                    "text-[18px] leading-[1.35] font-[550]",
                    !isSelected && date !== today && "text-field-ink",
                  )}
                >
                  {day}
                </span>
                <span
                  aria-hidden
                  className={cn("mt-1 size-1.5 rounded-full", type && (isSelected ? "bg-field-on-accent" : TYPE_DOT[type]))}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

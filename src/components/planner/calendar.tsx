"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { DayType } from "@/db/schema";
import { SHEET_ICON } from "@/components/sheet/sheet";
import { addDays, addMonths, dateRange, diffDays, formatLong, formatMonthSpan, isoWeekday, startOfWeek } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { handOver } from "./hand-over";
import { MONTH_COOKIE } from "./month-cookie";

const TYPE_DOT: Record<DayType, string> = {
  study: "bg-field-ink",
  light: "bg-amber-500",
  rest: "bg-emerald-500",
};
const TYPE_NAME: Record<DayType, string> = { study: "study day", light: "light day", rest: "rest day" };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Height of one week, in px. Matches h-12. */
const ROW = 48;
/** How far you can go either way from the open day: about a year. */
const WEEKS = 52;
const MONTHS = 12;

const keptFocus = handOver<true>();
/** The last choice in this tab. Newer than the prop when a page comes from the router's cache. */
let lastMonth: boolean | undefined;

/** Every page there is, each a list of its days. */
function getPages(month: boolean, date: string): string[][] {
  if (month) {
    const middle = `${date.slice(0, 8)}01`;
    return Array.from({ length: MONTHS * 2 + 1 }, (_, i) => {
      const first = addMonths(middle, i - MONTHS);
      return dateRange(first, addDays(addMonths(first, 1), -1));
    });
  }
  const middle = startOfWeek(date);
  return Array.from({ length: WEEKS * 2 + 1 }, (_, i) => {
    const first = addDays(middle, (i - WEEKS) * 7);
    return dateRange(first, addDays(first, 6));
  });
}

/** Which row of its month a day is in, from 0. */
const rowOf = (date: string) => diffDays(startOfWeek(`${date.slice(0, 8)}01`), startOfWeek(date)) / 7;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Props = {
  selected: string;
  today: string;
  /** Saved day types; dates without one have no dot. */
  types: Record<string, DayType>;
  /** Whether it starts as a month. */
  month: boolean;
};

/** One week of dates that opens into a month. Swiping or the arrows move by a whole week or month. */
export function Calendar({ selected, today, types, month: startMonth }: Props) {
  const [month, setMonth] = useState(() => lastMonth ?? startMonth);
  const [pages, setPages] = useState(() => getPages(month, selected));
  const [page, setPage] = useState(month ? MONTHS : WEEKS);
  /** Shows the right page before the browser can scroll. Never changes, so React leaves it alone once it's cleared. */
  const [startAt] = useState(() => ({ translate: `${page * -100}%` }));
  const nav = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  /** Where a click on an arrow is heading, so quick clicks add up. */
  const heading = useRef<number | null>(null);
  /** The page to be on and the rows to slide by, after switching between week and month. */
  const switched = useRef({ page, slide: 0 });

  const days = pages[page];
  const rows = month ? rowOf(days[days.length - 1]) + 1 : 1;

  useLayoutEffect(() => {
    const el = scroller.current!;
    const { page, slide } = switched.current;
    heading.current = null;
    track.current!.style.translate = "none";
    el.scrollLeft = page * el.clientWidth;
    if (slide && !reducedMotion()) {
      track.current!.animate([{ translate: `0 ${slide * ROW}px` }, { translate: "0 0" }], {
        duration: 460,
        easing: "cubic-bezier(0.32, 0.72, 0, 1)",
      });
    }
  }, [pages]);

  useLayoutEffect(() => {
    const el = nav.current!;
    if (keptFocus.take()) current.current?.focus({ preventScroll: true });
    return () => {
      if (el.contains(document.activeElement)) keptFocus.leave(true);
    };
  }, []);

  function goTo(next: number) {
    const el = scroller.current!;
    heading.current = Math.max(0, Math.min(pages.length - 1, next));
    el.scrollTo({ left: heading.current * el.clientWidth, behavior: reducedMotion() ? "auto" : "smooth" });
  }

  function onScroll() {
    const el = scroller.current!;
    const at = el.scrollLeft / el.clientWidth;
    if (heading.current !== null && Math.abs(at - heading.current) < 0.02) heading.current = null;
    setPage(Math.max(0, Math.min(pages.length - 1, Math.round(at))));
  }

  function toggle() {
    const next = !month;
    // Stay on what's showing: the open day if it's there, or else the middle of the week or the start of the month.
    const day = days.includes(selected) ? selected : month ? days[0] : days[3];
    const nextPages = getPages(next, selected);
    const found = nextPages.findIndex((p) => p.includes(day));
    const nextPage = found < 0 ? (day < selected ? 0 : nextPages.length - 1) : found;
    switched.current = { page: nextPage, slide: next ? -rowOf(day) : rowOf(day) };
    setMonth(next);
    setPages(nextPages);
    setPage(nextPage);
    lastMonth = next;
    document.cookie = `${MONTH_COOKIE}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  }

  const unit = month ? "month" : "week";
  const arrow = cn(SHEET_ICON, "text-field-muted hover:text-field-ink disabled:cursor-default disabled:opacity-40");
  const showsToday = selected === today && days.includes(today);

  return (
    <nav ref={nav} aria-label="Dates" className="-mt-2 mb-5">
      <div className="flex min-h-11 items-center">
        <button
          type="button"
          className="-ml-2 flex h-11 items-center gap-1.5 rounded-field-small px-2 text-[17px] font-[550] tracking-[-0.015em] whitespace-nowrap"
          aria-expanded={month}
          onClick={toggle}
        >
          <span aria-live="polite">{formatMonthSpan(days[0], days[days.length - 1])}</span>
          <ChevronDown
            aria-hidden
            className={cn(
              "text-field-muted transition-[rotate] duration-field-move ease-field",
              month && "rotate-180",
            )}
          />
          <span className="sr-only">{month ? "Show one week" : "Show the whole month"}</span>
        </button>
        <div className="-mr-3 ml-auto flex items-center md:mr-0">
          {!showsToday && (
            <Link
              href={`/plan?date=${today}`}
              replace
              scroll={false}
              transitionTypes={["day"]}
              className="grid h-11 place-items-center rounded-field-small px-2.5 text-[15px] font-[550] text-field-accent-text"
              onClick={(e) => {
                if (selected !== today) return;
                e.preventDefault();
                goTo(month ? MONTHS : WEEKS);
              }}
            >
              Today
            </Link>
          )}
          <button
            type="button"
            className={arrow}
            aria-label={`Previous ${unit}`}
            disabled={page === 0}
            onClick={() => goTo((heading.current ?? page) - 1)}
          >
            <ChevronLeft aria-hidden />
          </button>
          <button
            type="button"
            className={arrow}
            aria-label={`Next ${unit}`}
            disabled={page === pages.length - 1}
            onClick={() => goTo((heading.current ?? page) + 1)}
          >
            <ChevronRight aria-hidden />
          </button>
        </div>
      </div>

      <div aria-hidden className="grid grid-cols-7 pt-1 pb-0.5 text-center text-[13px] leading-[1.4] text-field-muted">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <div
        ref={scroller}
        className="no-scrollbar snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain transition-[height] duration-field-move ease-field"
        style={{ height: rows * ROW }}
        onScroll={onScroll}
        onPointerDown={() => (heading.current = null)}
      >
        <ol ref={track} className="flex items-start" style={startAt}>
          {pages.map((dates, i) => (
            <li key={dates[0]} className="w-full flex-none snap-start snap-always" inert={i !== page}>
              {Math.abs(i - page) <= 2 && (
                <ol className="grid grid-cols-7">
                  {dates.map((date, d) => (
                    <li key={date} style={d === 0 ? { gridColumnStart: isoWeekday(date) } : undefined}>
                      <Day
                        ref={date === selected ? current : undefined}
                        date={date}
                        selected={date === selected}
                        today={date === today}
                        type={types[date]}
                      />
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

function Day({
  ref,
  date,
  selected,
  today,
  type,
}: {
  ref?: React.Ref<HTMLAnchorElement>;
  date: string;
  selected: boolean;
  today: boolean;
  type?: DayType;
}) {
  return (
    <Link
      ref={ref}
      href={`/plan?date=${date}`}
      replace
      scroll={false}
      transitionTypes={["day"]}
      aria-current={selected ? "date" : undefined}
      aria-label={[formatLong(date), today && "today", type && TYPE_NAME[type]].filter(Boolean).join(", ")}
      className="group/day grid h-12 place-items-center outline-none"
    >
      <span
        className={cn(
          "flex h-11 w-11 flex-col items-center justify-center rounded-field-control text-[17px] leading-[1.3] font-[550] transition-[color,background-color] duration-field-press group-focus-visible/day:outline-2 group-focus-visible/day:-outline-offset-2 group-focus-visible/day:outline-current",
          selected
            ? "bg-field-accent text-field-on-accent"
            : cn("group-hover/day:bg-field-sunk", today && "text-field-accent-text"),
        )}
      >
        {Number(date.slice(8))}
        <span
          className={cn("mt-0.5 size-1.5 rounded-full", type && (selected ? "bg-field-on-accent" : TYPE_DOT[type]))}
        />
      </span>
    </Link>
  );
}

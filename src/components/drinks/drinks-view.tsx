"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HeroText, SHEET_ICON, sheetButton, SheetPage } from "@las-vejas/field/sheet";
import { BUTTON } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import type { Drink } from "@/db/schema";
import { addDays, formatDayMonth, formatWeekdayShort, MONTHS } from "@/lib/dates";
import { cansText, countByKind, drinkLabel, DRINKS, weeklyAverage } from "@/lib/drinks";
import { cn } from "@/lib/utils";
import { DrinkButtons } from "./drink-buttons";
import { DrinkDialog } from "./drink-dialog";
import { DrinkIcon } from "./drink-icon";
import { MonthStrips } from "./month-strips";
import { useLogDrink } from "./use-log-drink";

const HEADING = "text-[17px] font-[550] tracking-[-0.015em]";
const FIRST_ROWS = 20;

/** The year in cans: how many each month, of which, and every one of them. `drinks` is newest first. */
export function DrinksView({ drinks, today }: { drinks: Drink[]; today: string }) {
  const thisYear = Number(today.slice(0, 4));
  const firstEver = drinks.at(-1)?.date ?? today;
  const [year, setYear] = useState(thisYear);
  const [month, setMonth] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const log = useLogDrink();

  const inYear = drinks.filter((d) => d.date.startsWith(`${year}-`));
  const months = MONTHS.map((_, i) => inYear.filter((d) => Number(d.date.slice(5, 7)) === i + 1));
  const shown = month === null ? inYear : months[month];
  const counts = countByKind(shown);
  const rows = all ? shown : shown.slice(0, FIRST_ROWS);
  const average = weeklyAverage(inYear.length, String(year), firstEver, today);

  function changeYear(to: number) {
    setYear(to);
    setMonth(null);
    setAll(false);
  }

  function pickMonth(to: number | null) {
    setMonth(to);
    setAll(false);
  }

  return (
    <>
      <SheetPage
        hero={
          <>
            <MonthStrips
              values={months.map((m) => m.length)}
              picked={month}
              onPick={pickMonth}
              className="mb-3 h-[84px] w-full flex-none md:order-last md:mb-0 md:h-[132px] md:w-[46%]"
            />
            <HeroText
              title={month === null ? "Drinks" : MONTHS[month]}
              detail={`${shown.length ? cansText(shown.length) : "No cans"}${month === null ? ` in ${year}` : ""}`}
            >
              {/* Phones have these on the sheet, as the graph leaves no room here. */}
              {DRINKS.map(({ kind, label }) => (
                <button key={kind} type="button" className={cn(sheetButton(), "max-md:hidden")} onClick={() => log(kind)}>
                  Add {label}
                </button>
              ))}
            </HeroText>
          </>
        }
      >
        <DrinkButtons counts={countByKind(drinks.filter((d) => d.date === today))} className="mb-5 md:hidden" />
        <div className="mb-1.5 flex min-h-11 items-center gap-0.5">
          <h2 className={cn(HEADING, "flex-1")}>{month === null ? year : `${MONTHS[month]} ${year}`}</h2>
          {month !== null && (
            <Button variant="secondary" className={BUTTON} onClick={() => pickMonth(null)}>
              Show whole year
            </Button>
          )}
          {month === null && Number(firstEver.slice(0, 4)) < thisYear && (
            <>
              <button
                type="button"
                className={cn(SHEET_ICON, "text-field-muted disabled:opacity-40")}
                aria-label="Year before"
                disabled={year <= Number(firstEver.slice(0, 4))}
                onClick={() => changeYear(year - 1)}
              >
                <ChevronLeft aria-hidden />
              </button>
              <button
                type="button"
                className={cn(SHEET_ICON, "text-field-muted disabled:opacity-40")}
                aria-label="Year after"
                disabled={year >= thisYear}
                onClick={() => changeYear(year + 1)}
              >
                <ChevronRight aria-hidden />
              </button>
            </>
          )}
        </div>

        {shown.length === 0 ? (
          <p className="text-[15px] text-field-muted">
            {month === null ? "Each can you add shows up here." : "Nothing logged this month."}
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-3 pb-6 md:max-w-[520px]">
              {DRINKS.map(({ kind, label }) => (
                <Figure key={kind} label={label} value={String(counts[kind])} />
              ))}
              {month === null && <Figure label="Cans a week" value={average.toFixed(1)} />}
            </dl>
            <h2 className={cn(HEADING, "flex min-h-11 items-center")}>Every can</h2>
            <ul>
              {rows.map((d) => (
                <li key={d.id} className="border-b border-field-line last:border-b-0">
                  <button
                    type="button"
                    className="flex min-h-16 w-full items-center gap-3.5 py-[9px] text-left [&>svg]:text-field-muted"
                    aria-label={`Edit ${drinkLabel(d.kind)}, ${dayText(d.date, today)}, ${d.time}`}
                    onClick={() => setOpenId(d.id)}
                  >
                    <DrinkIcon kind={d.kind} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[16px] leading-[1.4] font-[550]">{drinkLabel(d.kind)}</b>
                      <small className="block text-[14px] leading-[1.4] text-field-muted">{dayText(d.date, today)}</small>
                    </span>
                    <time className="text-[15px] font-medium">{d.time}</time>
                  </button>
                </li>
              ))}
            </ul>
            {rows.length < shown.length && (
              <Button variant="secondary" className={cn(BUTTON, "mt-4")} onClick={() => setAll(true)}>
                Show all {shown.length}
              </Button>
            )}
          </>
        )}
      </SheetPage>
      <DrinkDialog drink={drinks.find((d) => d.id === openId) ?? null} onClose={() => setOpenId(null)} today={today} />
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-[14px] text-field-muted">{label}</dt>
      <dd className="text-[32px] leading-[1.1] font-medium tracking-[-0.035em]">{value}</dd>
    </div>
  );
}

function dayText(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return `${formatWeekdayShort(date)} ${formatDayMonth(date)}`;
}

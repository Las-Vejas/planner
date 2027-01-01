"use client";

import { useOptimistic } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { DrinkKind } from "@/db/schema";
import { DRINKS, type DrinkCounts } from "@/lib/drinks";
import { cn } from "@/lib/utils";
import { DrinkIcon } from "./drink-icon";
import { useLogDrink } from "./use-log-drink";

/** On Today: log a can, or see the year. */
export function DrinkSection({ counts }: { counts: DrinkCounts }) {
  return (
    <section className="pt-8">
      <div className="mb-1.5 flex min-h-11 items-center justify-between">
        <h2 className="text-[17px] font-[550] tracking-[-0.015em]">Energy drinks</h2>
        <Link
          href="/drinks"
          className="flex min-h-11 items-center text-[15px] font-[550] text-field-accent-text underline-offset-4 hover:underline"
        >
          See the year
        </Link>
      </div>
      <DrinkButtons counts={counts} />
    </section>
  );
}

/** One tap logs a can. `counts` is today's. */
export function DrinkButtons({ counts, className }: { counts: DrinkCounts; className?: string }) {
  const [view, bump] = useOptimistic(counts, (state, kind: DrinkKind) => ({ ...state, [kind]: state[kind] + 1 }));
  const log = useLogDrink(bump);
  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      {DRINKS.map(({ kind, label }) => (
        <button
          key={kind}
          type="button"
          aria-label={`Add ${label}, ${view[kind]} today`}
          onClick={() => log(kind)}
          className="flex min-h-16 items-center gap-3 rounded-field-control bg-field-sunk px-4 text-left transition-transform duration-field-press active:scale-[0.98] motion-reduce:transition-none"
        >
          <DrinkIcon kind={kind} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[16px] leading-[1.4] font-[550]">{label}</b>
            <small className="block text-[14px] leading-[1.4] text-field-muted">
              {view[kind] === 0 ? "None today" : `${view[kind]} today`}
            </small>
          </span>
          <Plus aria-hidden className="shrink-0 text-field-muted" />
        </button>
      ))}
    </div>
  );
}

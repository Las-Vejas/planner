"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { DayType } from "@/db/schema";
import { HeroText } from "@las-vejas/field/sheet";
import { SheetPage, useSheetControls } from "@las-vejas/field/sheet";
import { formatDuration, formatLong } from "@/lib/dates";
import { BlockDialog } from "./block-dialog";
import { Calendar } from "./calendar";
import { DayAside, DayHead, DayRows } from "./day-parts";
import { GenerateDialog } from "./generate-dialog";
import { handOver } from "./hand-over";
import type { SearchHit } from "@/server/search-actions";
import type { DayViewData } from "./types";
import { useDay } from "./use-day";

const keptTop = handOver<number>();

type Props = {
  data: DayViewData;
  today: string;
  /** The saved type of each day that has one. */
  types: Record<string, DayType>;
  /** Whether the calendar starts as a month. */
  month: boolean;
};

/** Any day on Field Sheet: a calendar to pick from, then that day's blocks. Render with `key={date}`. */
export function DayView({ data, today, types, month }: Props) {
  const { date } = data;
  const day = useDay(data);
  const [reorder, setReorder] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useSheetControls<SearchHit>({
    onAdd: day.openNew,
    onPick: (hit) => {
      const found = hit.date === date && day.blocks.find((b) => b.id === hit.id);
      if (found) day.openEdit(found);
      return Boolean(found);
    },
  });

  useLayoutEffect(() => {
    const el = scroller.current!;
    el.scrollTop = keptTop.take() ?? 0;
    return () => keptTop.leave(el.scrollTop);
  }, []);

  return (
    <>
      <SheetPage
        scrollerRef={scroller}
        hero={
          <HeroText
            title={formatLong(date)}
            detail={
              day.blocks.length === 0
                ? "Nothing planned"
                : `${formatDuration(day.doneMin)} of ${formatDuration(day.planned)} done`
            }
          >
            <GenerateDialog />
          </HeroText>
        }
        aside={<DayAside title={date === today ? "Done today" : "Done"} day={day} />}
      >
        <Calendar selected={date} today={today} types={types} month={month} />
        <DayHead title="Blocks" day={day} reorder={reorder} onReorder={setReorder} />
        {day.blocks.length > 0 ? (
          <DayRows blocks={day.blocks} day={day} reorder={reorder} />
        ) : (
          <p className="text-[15px] text-field-muted">Add a block, or generate a plan from your templates.</p>
        )}
      </SheetPage>
      <BlockDialog {...day.dialogProps} />
    </>
  );
}

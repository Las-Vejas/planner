"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { DayType } from "@/db/schema";
import { HeroText } from "@/components/sheet/sheet";
import { SheetPage, useSheetControls } from "@/components/sheet/sheet-shell";
import { formatDuration, formatLong } from "@/lib/dates";
import { BlockDialog } from "./block-dialog";
import { DateStrip } from "./date-strip";
import { DayAside, DayHead, DayRows } from "./day-parts";
import { GenerateDialog } from "./generate-dialog";
import { handOver } from "./hand-over";
import type { DayViewData } from "./types";
import { useDay } from "./use-day";

const keptTop = handOver<number>();

type Props = {
  data: DayViewData;
  today: string;
  /** The days in the strip, and the saved type of each day that has one. */
  dates: string[];
  types: Record<string, DayType>;
};

/** Any day on Field Sheet: a strip of dates to pick from, then that day's blocks. Render with `key={date}`. */
export function DayView({ data, today, dates, types }: Props) {
  const { date } = data;
  const day = useDay(data);
  const [reorder, setReorder] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useSheetControls({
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
        aside={
          // Starts below the strip while it sits beside the blocks.
          <div className="md:pt-20 md:max-[1081px]:group-data-[sidebar=true]/sheet:pt-0">
            <DayAside title={date === today ? "Done today" : "Done"} day={day} />
          </div>
        }
      >
        <DateStrip dates={dates} selected={date} today={today} types={types} />
        <div className="pt-20">
          <DayHead title="Blocks" day={day} reorder={reorder} onReorder={setReorder} />
          {day.blocks.length > 0 ? (
            <DayRows blocks={day.blocks} day={day} reorder={reorder} />
          ) : (
            <p className="text-[15px] text-field-muted">Add a block, or generate a plan from your templates.</p>
          )}
        </div>
      </SheetPage>
      <BlockDialog {...day.dialogProps} />
    </>
  );
}

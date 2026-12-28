"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import type { Block } from "@/db/schema";
import { HeroText, sheetButton } from "@las-vejas/field/sheet";
import { SheetPage, useSheetControls } from "@las-vejas/field/sheet";
import { activityLabel } from "@/lib/activities";
import { addDays, addMinutesToTime, formatDuration, formatLong, minutesLocal, todayLocal, toMinutes } from "@/lib/dates";
import { pickFeatured, splitDay, timerSeconds } from "@/lib/now";
import { cn } from "@/lib/utils";
import { BlockDialog } from "./block-dialog";
import { DayAside, DayHead, DayRows } from "./day-parts";
import type { HabitDay } from "@/server/habit-queries";
import type { SearchHit } from "@/server/search-actions";
import { HabitList } from "./habit-list";
import type { DayViewData } from "./types";
import { useDay } from "./use-day";
import { formatClock, saveTimer, secondsLeft, useFocusTimer } from "./use-focus-timer";

const EXTRA_SECONDS = 5 * 60;

const GROUP = "pt-5 pb-0.5 text-[14px] text-field-muted";
/** Current time, every second while a timer is on screen, otherwise every 10 seconds. */
function useNow(serverNow: number, fast: boolean) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = requestAnimationFrame(tick);
    const id = setInterval(tick, fast ? 1000 : 10_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [fast]);
  return now;
}

/** Today on Field Sheet: what's on now sits on the colour, the rest of the day on the sheet. Render with `key={date}`. */
export function TodayView({
  data,
  habits,
  serverNow,
}: {
  data: DayViewData;
  habits: HabitDay[];
  serverNow: number;
}) {
  const { date, subjects } = data;
  const router = useRouter();
  const day = useDay(data);
  const timer = useFocusTimer(date);
  const [focus, setFocus] = useState(false);
  const [reorder, setReorder] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const finishButton = useRef<HTMLButtonElement>(null);

  const now = useNow(serverNow, timer !== null);
  const minutes = minutesLocal(new Date(now));

  // A timer keeps its block on the colour, even after the block's time is over.
  const timed = timer && day.blocks.find((b) => b.id === timer.blockId && !b.done);
  const picked = pickFeatured(day.blocks, minutes);
  const block = timed || picked?.block || null;
  const { later, earlier } = splitDay(day.blocks, minutes, block?.id ?? null);
  const inFocus = focus && Boolean(timed);

  useSheetControls<SearchHit>({
    focus: inFocus,
    onAdd: day.openNew,
    onPick: (hit) => {
      const found = hit.date === date && day.blocks.find((b) => b.id === hit.id);
      if (found) day.openEdit(found);
      return Boolean(found);
    },
  });

  // Past midnight, load the new day.
  const localDate = todayLocal(new Date(now));
  useEffect(() => {
    if (localDate > date) router.refresh();
  }, [localDate, date, router]);

  useEffect(() => {
    if (!inFocus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setFocus(false);
      startButton.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inFocus]);

  function openFocus() {
    if (!block) return;
    if (!timed) {
      const at = new Date();
      saveTimer({ date, blockId: block.id, endsAt: at.getTime() + timerSeconds(block, at, minutesLocal(at)) * 1000 });
    }
    scroller.current?.scrollTo({ top: 0 });
    setFocus(true);
    setTimeout(() => finishButton.current?.focus({ preventScroll: true }), 60);
  }

  function leaveFocus() {
    setFocus(false);
    setTimeout(() => startButton.current?.focus({ preventScroll: true }), 60);
  }

  function pauseOrResume() {
    if (!timer) return;
    const base = { date, blockId: timer.blockId };
    const left = secondsLeft(timer, Date.now());
    saveTimer(timer.endsAt === undefined ? { ...base, endsAt: Date.now() + left * 1000 } : { ...base, left });
  }

  function addTime() {
    if (timer) saveTimer({ date, blockId: timer.blockId, endsAt: Date.now() + EXTRA_SECONDS * 1000 });
  }

  function finish(done: Block) {
    if (timer?.blockId === done.id) saveTimer(null);
    setFocus(false);
    day.toggle(done.id, true);
  }

  const left = timed && timer ? secondsLeft(timer, now) : 0;
  const label = (b: Block) => activityLabel(b.kind, b.subjectId, subjects);
  const following = later[0];

  return (
    <>
      <SheetPage
        scrollerRef={scroller}
        hero={
          block ? (
            <HeroText
              title={label(block)}
              detail={
                <>
                  {timed && left === 0
                    ? "Time’s up"
                    : timed
                      ? `${timer?.endsAt === undefined ? "Timer paused" : "Timer on"}, ${formatClock(left)} left`
                      : whenText(block, picked?.state === "now", minutes)}
                  {block.note && `. ${block.note}`}
                </>
              }
            >
              <button
                type="button"
                className={sheetButton({ icon: true })}
                aria-label={`Edit ${label(block)}`}
                onClick={() => day.openEdit(block)}
              >
                <Pencil aria-hidden />
              </button>
              <button type="button" className={sheetButton()} onClick={() => finish(block)}>
                Mark done
              </button>
              <button ref={startButton} type="button" className={sheetButton({ main: true })} onClick={openFocus}>
                {timed ? "Open timer" : "Start timer"}
              </button>
            </HeroText>
          ) : day.blocks.length ? (
            <HeroText
              title={day.blocks.every((b) => b.done) ? "All done for today" : "Nothing left today"}
              detail={`${formatDuration(day.doneMin)} of ${formatDuration(day.planned)} done`}
            >
              <Link href={`/plan?date=${addDays(date, 1)}`} className={sheetButton({ main: true })}>
                See tomorrow
              </Link>
            </HeroText>
          ) : (
            <HeroText title="Nothing planned today" detail="Add a block, or fill the day from Plan">
              <button type="button" className={sheetButton({ main: true })} onClick={day.openNew}>
                Add a block
              </button>
            </HeroText>
          )
        }
        focus={
          <>
            <div
              className={cn(
                left >= 6000 ? "text-[length:min(25cqi,208px,42vh)]" : "text-[length:min(31cqi,208px,42vh)]",
                "leading-[0.95] font-medium tracking-[-0.04em] whitespace-nowrap",
              )}
              role="timer"
            >
              {[...formatClock(left)].map((c, i) =>
                c === ":" ? (
                  c
                ) : (
                  // Each digit has a fixed width, so the numbers don't shift every second.
                  <i key={i} className="inline-block w-[0.6em] tracking-[0] not-italic">
                    {c}
                  </i>
                ),
              )}
            </div>
            <p className="mt-3.5 text-[18px]">
              {timed && label(timed)}
              {left === 0 && timed ? ", time’s up" : timer?.endsAt === undefined && timed ? ", paused" : ""}
            </p>
            <div className="mt-7 flex gap-2">
              <button type="button" className={sheetButton()} onClick={left === 0 ? addTime : pauseOrResume}>
                {left === 0 ? "5 more minutes" : timer?.endsAt === undefined ? "Carry on" : "Pause"}
              </button>
              <button
                ref={finishButton}
                type="button"
                className={sheetButton({ main: true })}
                onClick={() => timed && finish(timed)}
              >
                Finish
              </button>
            </div>
          </>
        }
        peek={{
          label: following ? `${label(following)} is next` : "Back to today",
          time: following?.startTime,
          onClick: leaveFocus,
        }}
        aside={<DayAside title="Done today" day={day} />}
      >
        <DayHead title={formatLong(date)} day={day} reorder={reorder} onReorder={setReorder} />
        {reorder ? (
          <DayRows blocks={day.blocks} day={day} reorder />
        ) : (
          <>
            {later.length > 0 && <DayRows blocks={later} day={day} />}
            {later.length === 0 && block && <p className={GROUP}>Nothing after this.</p>}
            {earlier.length > 0 && (
              <>
                <h3 className={GROUP}>Earlier</h3>
                <DayRows blocks={earlier} day={day} />
              </>
            )}
          </>
        )}
        <HabitList habits={habits} today={date} />
      </SheetPage>
      <BlockDialog {...day.dialogProps} />
    </>
  );
}

function whenText(block: Block, isNow: boolean, minutes: number) {
  if (isNow) return `Now, until ${addMinutesToTime(block.startTime, block.durationMin)}`;
  return `At ${block.startTime}, in ${formatDuration(toMinutes(block.startTime) - minutes)}`;
}

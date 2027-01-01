"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import type { Block } from "@/db/schema";
import { toast } from "sonner";
import { HeroText, sheetButton } from "@las-vejas/field/sheet";
import { SheetPage, useSheetControls } from "@las-vejas/field/sheet";
import { activityLabel } from "@/lib/activities";
import { cardsText } from "@/lib/connections";
import { addDays, addMinutesToTime, formatDuration, formatLong, minutesLocal, todayLocal, toMinutes } from "@/lib/dates";
import { pickFeatured, splitDay, timerSeconds } from "@/lib/now";
import { cn } from "@/lib/utils";
import { BlockDialog } from "./block-dialog";
import { ConnectedItems, type Connected } from "./connected";
import { DayAside, DayHead, DayRows } from "./day-parts";
import type { HabitDay } from "@/server/habit-queries";
import type { SearchHit } from "@/server/search-actions";
import { startStudyTimer } from "@/server/study-actions";
import { DrinkSection } from "@/components/drinks/drink-buttons";
import type { DrinkCounts } from "@/lib/drinks";
import { HabitList } from "./habit-list";
import type { DayViewData } from "./types";
import { useConnections } from "./use-connections";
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
  drinks,
  connected,
  serverNow,
}: {
  data: DayViewData;
  habits: HabitDay[];
  drinks: DrinkCounts;
  connected: Connected;
  serverNow: number;
}) {
  const { date, subjects } = data;
  const router = useRouter();
  const day = useDay(data);
  const timer = useFocusTimer(date);
  const { study, recall } = useConnections(connected.study || connected.recall) ?? {};
  const [starting, startStudy] = useTransition();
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
  const cards = recall?.state === "ok" && recall.data.due > 0 ? { text: cardsText(recall.data.due), url: recall.url } : null;
  // On a study block, Study's timer takes the place of Planner's own.
  const studying = !timed && block?.kind === "subject" && study?.state === "ok" ? study.data.timer : null;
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

  /** Study keeps the time for its subjects. If it can't start, Planner's own timer does. */
  function start() {
    if (!block || timed || block.kind !== "subject" || !connected.study) return openFocus();
    startStudy(async () => {
      const result = await startStudyTimer(block.id).catch(() => ({ ok: false as const, error: "Can’t reach Study" }));
      if (result.ok) return window.location.assign(result.url);
      toast(`${result.error}, so this timer isn’t saved there`);
      openFocus();
    });
  }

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
  const items = <ConnectedItems on={connected} now={study && recall ? { study, recall } : null} today={date} />;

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
                  {studying && `. Study’s timer is ${studying.paused ? "paused" : "on"}${studying.subject && studying.subject !== label(block) ? ` for ${studying.subject}` : ""}`}
                  {!timed && block.kind === "flashcards" && cards && `. ${cards.text}`}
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
              {studying && study?.state === "ok" ? (
                <a href={`${study.url}/timer`} className={sheetButton({ main: true })}>
                  Open timer
                </a>
              ) : !timed && block.kind === "flashcards" && cards ? (
                <a href={`${cards.url}/study/all`} className={sheetButton({ main: true })}>
                  Study cards
                </a>
              ) : (
                <button
                  ref={startButton}
                  type="button"
                  className={cn(sheetButton({ main: true }), "disabled:opacity-60")}
                  disabled={starting}
                  onClick={start}
                >
                  {timed ? "Open timer" : starting ? "Starting" : "Start timer"}
                </button>
              )}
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
        aside={
          <DayAside title="Done today" day={day}>
            <div className="max-md:hidden">{items}</div>
          </DayAside>
        }
      >
        <DayHead title={formatLong(date)} day={day} reorder={reorder} onReorder={setReorder} />
        {reorder ? (
          <DayRows blocks={day.blocks} day={day} reorder />
        ) : (
          <>
            {later.length > 0 && <DayRows blocks={later} day={day} cards={cards?.text} />}
            {later.length === 0 && block && <p className={GROUP}>Nothing after this.</p>}
            {earlier.length > 0 && (
              <>
                <h3 className={GROUP}>Earlier</h3>
                <DayRows blocks={earlier} day={day} cards={cards?.text} />
              </>
            )}
          </>
        )}
        {/* On phones the narrow column is at the very end, too far down for these. */}
        {(connected.study || connected.recall) && <div className="flex gap-5 pt-8 md:hidden">{items}</div>}
        <DrinkSection counts={drinks} />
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

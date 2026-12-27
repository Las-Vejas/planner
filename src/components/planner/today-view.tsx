"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpDown, ChevronDown, ChevronUp, PanelLeft, Pencil, Plus, Settings, Undo2 } from "lucide-react";
import type { Block } from "@/db/schema";
import {
  BAR_ICON,
  FADES,
  Sheet,
  SHEET_ICON,
  SheetApp,
  sheetButton,
  SheetHero,
  SheetScroller,
} from "@/components/sheet/sheet";
import { PhoneMenu } from "@/components/sheet/phone-menu";
import { SearchBar, SearchResults, useSearch } from "@/components/sheet/sheet-search";
import { SheetSidebar, SheetTabs } from "@/components/sheet/sheet-nav";
import { SIDEBAR_COOKIE } from "@/components/sheet/sidebar-cookie";
import { Checkbox } from "@/components/ui/checkbox";
import { activityColor, activityLabel } from "@/lib/activities";
import { addDays, addMinutesToTime, formatLong, minutesLocal, todayLocal, toMinutes } from "@/lib/dates";
import { pickFeatured, splitDay, timerSeconds } from "@/lib/now";
import { cn } from "@/lib/utils";
import { ActivityIcon } from "./activity-icon";
import { BlockDialog } from "./block-dialog";
import { formatDuration } from "./block-row";
import { DayTypePicker } from "./day-type-picker";
import type { DayViewData, SubjectOption } from "./types";
import { useDay } from "./use-day";
import { formatClock, saveTimer, secondsLeft, useFocusTimer } from "./use-focus-timer";

const EXTRA_SECONDS = 5 * 60;

const GROUP = "pt-5 pb-0.5 text-[14px] text-field-muted";
const HEAD_ICON = cn(
  SHEET_ICON,
  "text-field-muted disabled:cursor-default disabled:opacity-40 aria-pressed:bg-field-sunk aria-pressed:text-field-ink",
);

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
export function TodayView({ data, serverNow, sidebar }: { data: DayViewData; serverNow: number; sidebar: boolean }) {
  const { date, subjects } = data;
  const router = useRouter();
  const day = useDay(data);
  const timer = useFocusTimer(date);
  const [focus, setFocus] = useState(false);
  const [side, setSide] = useState(sidebar);
  const [reorder, setReorder] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const finishButton = useRef<HTMLButtonElement>(null);

  const search = useSearch((hit) => {
    const block = hit.date === date && day.blocks.find((b) => b.id === hit.id);
    if (block) day.openEdit(block);
    else router.push(`/plan?date=${hit.date}`);
  });

  const now = useNow(serverNow, timer !== null);
  const minutes = minutesLocal(new Date(now));

  // A timer keeps its block on the colour, even after the block's time is over.
  const timed = timer && day.blocks.find((b) => b.id === timer.blockId && !b.done);
  const picked = pickFeatured(day.blocks, minutes);
  const block = timed || picked?.block || null;
  const { later, earlier } = splitDay(day.blocks, minutes, block?.id ?? null);
  const inFocus = focus && Boolean(timed);
  const sideOpen = side && !inFocus;
  const mode = inFocus ? "focus" : search.open && search.query ? "search" : "rest";

  // Past midnight, load the new day.
  const localDate = todayLocal(new Date(now));
  useEffect(() => {
    if (localDate > date) router.refresh();
  }, [localDate, date, router]);

  const { show: showSearch } = search;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inFocus && e.key === "Escape") {
        setFocus(false);
        startButton.current?.focus({ preventScroll: true });
      } else if (!inFocus && !day.dialogProps.open && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        showSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toggleSidebar() {
    setSide(!side);
    document.cookie = `${SIDEBAR_COOKIE}=${side ? 0 : 1}; path=/; max-age=31536000; samesite=lax`;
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

  const row = (b: Block, i: number, all: Block[]) => (
    <TodayRow
      key={b.id}
      block={b}
      subjects={subjects}
      onEdit={() => day.openEdit(b)}
      onToggle={(done) => day.toggle(b.id, done)}
      reorder={
        reorder
          ? { first: i === 0, last: i === all.length - 1, move: (direction) => day.move(b.id, direction) }
          : undefined
      }
    />
  );

  return (
    <SheetApp data-mode={mode} data-sidebar={sideOpen} data-search={search.open} onClick={search.onClickAway}>
      <header className="absolute inset-x-0 top-[env(safe-area-inset-top)] z-3 flex h-14 items-center pr-3.5 pl-[22px] md:pl-3.5">
        <button
          type="button"
          className={cn(
            SHEET_ICON,
            BAR_ICON,
            "max-md:hidden group-data-[mode=focus]/sheet:invisible",
            sideOpen && "text-field-ink md:hover:bg-field-sunk",
          )}
          aria-label="Sidebar"
          aria-pressed={side}
          onClick={toggleSidebar}
        >
          <PanelLeft aria-hidden />
        </button>
        <span
          className={cn(
            "text-[16px] font-semibold tracking-[-0.01em] transition-[color] duration-200 ease-[ease] md:mr-4 md:ml-0.5",
            sideOpen && "md:text-field-ink",
          )}
        >
          Planner
        </span>
        <SheetTabs hidden={sideOpen || inFocus} />
        <Link
          href="/settings"
          className={cn(SHEET_ICON, BAR_ICON, FADES, "mr-[42px] ml-auto max-md:hidden")}
          aria-label="Settings"
          inert={search.open || sideOpen || inFocus}
        >
          <Settings aria-hidden />
        </Link>
        <div className="sheet-layer" inert={inFocus}>
          <SearchBar search={search} />
        </div>
      </header>

      <SheetSidebar open={sideOpen} />

      {/* Above the scroll area, which still covers this space. */}
      <section
        className="sheet-layer absolute inset-x-0 top-(--sheet-bar) bottom-(--sheet-peek) z-1 flex flex-col items-center justify-center px-6 text-center inert:scale-96"
        inert={!inFocus}
        aria-label="Timer"
      >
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
      </section>

      <SheetScroller ref={scroller}>
        <SheetHero>
          <div
            className="sheet-layer flex h-[212px] flex-col justify-end px-[22px] pb-6 md:h-[164px] md:flex-row md:items-end md:justify-between md:gap-6 md:px-6 md:pb-[22px]"
            inert={mode !== "rest"}
          >
            {block ? (
              <Now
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
              </Now>
            ) : day.blocks.length ? (
              <Now
                title={day.blocks.every((b) => b.done) ? "All done for today" : "Nothing left today"}
                detail={`${formatDuration(day.doneMin)} of ${formatDuration(day.planned)} done`}
              >
                <Link href={`/plan?date=${addDays(date, 1)}`} className={sheetButton({ main: true })}>
                  See tomorrow
                </Link>
              </Now>
            ) : (
              <Now title="Nothing planned today" detail="Add a block, or fill the day from Plan">
                <button type="button" className={sheetButton({ main: true })} onClick={day.openNew}>
                  Add a block
                </button>
              </Now>
            )}
          </div>
        </SheetHero>

        <Sheet>
          <button
            type="button"
            className="sheet-layer absolute inset-x-0 top-0 z-2 flex h-16 w-full items-center gap-3 px-[22px] text-[15px]"
            inert={!inFocus}
            onClick={leaveFocus}
          >
            <ChevronUp aria-hidden />
            <span>{following ? `${label(following)} is next` : "Back to today"}</span>
            {following && <time className="ml-auto text-field-muted">{following.startTime}</time>}
          </button>

          <div
            className="sheet-layer absolute inset-x-0 top-0 px-2.5 pt-2.5 pb-10 md:max-w-[1180px]"
            inert={mode !== "search"}
          >
            <SearchResults search={search} today={date} subjects={subjects} />
          </div>

          <div
            className="sheet-layer px-[22px] pt-5 pb-[calc(110px+env(safe-area-inset-bottom))] md:grid md:max-w-[1180px] md:grid-cols-[minmax(0,1fr)_270px] md:gap-11 md:px-6 md:pb-10 md:max-[1081px]:group-data-[sidebar=true]/sheet:block"
            inert={mode !== "rest"}
            hidden={mode === "search"}
          >
            <section aria-label="Blocks">
              <div className="mb-1.5 flex min-h-11 items-center gap-0.5">
                <div className="flex-1">
                  <h2 className="text-[17px] font-[550] tracking-[-0.015em]">{formatLong(date)}</h2>
                </div>
                <button
                  type="button"
                  className={HEAD_ICON}
                  aria-label="Undo last change"
                  disabled={!day.canUndo}
                  onClick={day.undo}
                >
                  <Undo2 aria-hidden />
                </button>
                <button
                  type="button"
                  className={HEAD_ICON}
                  aria-label="Reorder blocks"
                  aria-pressed={reorder}
                  disabled={day.blocks.length < 2}
                  onClick={() => setReorder(!reorder)}
                >
                  <ArrowUpDown aria-hidden />
                </button>
                <button
                  type="button"
                  className="ml-2 hidden h-10 items-center gap-2 rounded-xl bg-field-accent px-3.5 text-[15px] font-[550] text-field-on-accent md:flex"
                  onClick={day.openNew}
                >
                  <Plus aria-hidden />
                  Add block
                </button>
              </div>

              {reorder ? (
                <ul>{day.blocks.map(row)}</ul>
              ) : (
                <>
                  {later.length > 0 && <ul>{later.map(row)}</ul>}
                  {later.length === 0 && block && <p className={GROUP}>Nothing after this.</p>}
                  {earlier.length > 0 && (
                    <>
                      <h3 className={GROUP}>Earlier</h3>
                      <ul>{earlier.map(row)}</ul>
                    </>
                  )}
                </>
              )}
            </section>

            <aside>
              <div className="mt-7 md:mt-2.5 md:max-[1081px]:group-data-[sidebar=true]/sheet:mt-7">
                <h3 className="mb-2.5 text-[15px] font-[550]">Done today</h3>
                <strong className="block text-[32px] leading-[1.1] font-medium tracking-[-0.035em]">
                  {formatDuration(day.doneMin)}
                </strong>
                <p className="text-[14px] text-field-muted">
                  {day.planned ? `of ${formatDuration(day.planned)} planned` : "Nothing planned yet"}
                </p>
                <div className="mt-3.5 h-1.5 overflow-hidden rounded-[3px] bg-field-sunk" aria-hidden>
                  <i
                    className="block h-full rounded-[3px] bg-field-accent transition-[width] duration-field-move ease-field"
                    style={{ width: `${day.planned ? (day.doneMin / day.planned) * 100 : 0}%` }}
                  />
                </div>
              </div>
              <div className="mt-7">
                <h3 className="mb-2.5 text-[15px] font-[550]">Kind of day</h3>
                <DayTypePicker className="w-full" value={day.dayType} onChange={day.changeType} />
              </div>
            </aside>
          </div>
        </Sheet>
      </SheetScroller>

      <PhoneMenu hidden={mode !== "rest"} onAdd={day.openNew} />
      <BlockDialog {...day.dialogProps} />
    </SheetApp>
  );
}

/** What sits on the colour: a title, a line about it, and its buttons. */
function Now({ title, detail, children }: { title: string; detail: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div>
        <h1 className="line-clamp-2 pb-[0.08em] text-[34px] leading-[1.08] font-medium tracking-[-0.036em] text-balance md:text-[length:clamp(32px,4.2cqi,46px)]">
          {title}
        </h1>
        <p className="mt-1.5 line-clamp-1 text-[16px]">{detail}</p>
      </div>
      <div className="mt-[18px] flex gap-2 md:mt-0 md:flex-none">{children}</div>
    </>
  );
}

function whenText(block: Block, isNow: boolean, minutes: number) {
  if (isNow) return `Now, until ${addMinutesToTime(block.startTime, block.durationMin)}`;
  return `At ${block.startTime}, in ${formatDuration(toMinutes(block.startTime) - minutes)}`;
}

function TodayRow({
  block,
  subjects,
  onEdit,
  onToggle,
  reorder,
}: {
  block: Block;
  subjects: SubjectOption[];
  onEdit: () => void;
  onToggle: (done: boolean) => void;
  reorder?: { first: boolean; last: boolean; move: (direction: "up" | "down") => void };
}) {
  const label = activityLabel(block.kind, block.subjectId, subjects);
  return (
    <li className="flex min-h-16 items-center border-b border-field-line last:border-b-0">
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-3.5 self-stretch py-[9px] text-left [&>svg]:text-field-muted"
        aria-label={`Edit ${label}, ${block.startTime}`}
        onClick={onEdit}
      >
        <ActivityIcon kind={block.kind} />
        <span className="min-w-0 flex-1">
          <b
            className={cn(
              "block truncate text-[16px] leading-[1.4] font-[550]",
              block.done && "text-field-muted line-through",
            )}
          >
            {label}
          </b>
          <small className="block truncate text-[14px] leading-[1.4] text-field-muted">
            {block.kind === "subject" && (
              <span
                aria-hidden
                className="mr-1.5 inline-block size-2 rounded-full"
                style={{ backgroundColor: activityColor(block.kind, block.subjectId, subjects) }}
              />
            )}
            {formatDuration(block.durationMin)}
            {block.note && `, ${block.note}`}
          </small>
        </span>
        <time className={cn("text-[15px] font-medium", block.done && "text-field-muted")}>{block.startTime}</time>
      </button>
      {reorder ? (
        <>
          <button
            type="button"
            className={cn(SHEET_ICON, "disabled:opacity-40")}
            aria-label={`Move ${label} up`}
            disabled={reorder.first}
            onClick={() => reorder.move("up")}
          >
            <ChevronUp aria-hidden />
          </button>
          <button
            type="button"
            className={cn(SHEET_ICON, "disabled:opacity-40")}
            aria-label={`Move ${label} down`}
            disabled={reorder.last}
            onClick={() => reorder.move("down")}
          >
            <ChevronDown aria-hidden />
          </button>
        </>
      ) : (
        <label className="flex size-11 cursor-pointer items-center justify-end">
          <Checkbox
            className="[&_svg]:size-[18px]"
            checked={block.done}
            onCheckedChange={(v) => onToggle(v === true)}
            aria-label={`Mark ${label} done`}
          />
        </label>
      )}
    </li>
  );
}

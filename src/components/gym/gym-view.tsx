"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { ChevronDown, ImageUp, Pencil } from "lucide-react";
import { HeroText, sheetButton, SheetPage } from "@las-vejas/field/sheet";
import { toast } from "sonner";
import { BUTTON, CONTROL, useAction } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { addDays, formatDayMonth, formatDuration, formatWeekdayShort, todayLocal } from "@/lib/dates";
import { shrinkImage } from "@/lib/shrink-image";
import { cn } from "@/lib/utils";
import { formatSets, parseNumber, sumSets } from "@/lib/workouts";
import { deleteSession, saveWorkout, scanWorkout, setInRotation, setPresetWeight } from "@/server/gym-actions";
import type { GymData, GymSession, GymWorkout } from "@/server/gym-queries";
import { PresetEditor } from "./preset-editor";
import { draftFromScan, draftFromWorkout, WorkoutReview, type Draft } from "./workout-review";

type PresetRow = GymWorkout["exercises"][number];

const HEADING = "text-[17px] font-[550] tracking-[-0.015em]";

function dayText(date: string, today: string) {
  if (date === today) return "today";
  if (date === addDays(today, -1)) return "yesterday";
  return `${formatWeekdayShort(date)} ${formatDayMonth(date)}`;
}

/** The next workout with its weights, marking it done, and past workouts. */
export function GymView({ data, today, canImport }: { data: GymData; today: string; canImport: boolean }) {
  const { workouts, nextId, sessions } = data;
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState(false);
  /** Weights as typed, by preset exercise. They are saved when you leave the field. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [marking, runMark] = useAction();
  const [, runWeight] = useAction();
  const [reading, startReading] = useTransition();
  const files = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const workout = workouts.find((w) => w.id === (pickedId ?? nextId)) ?? workouts[0] ?? null;

  function open(next: Draft) {
    setDraft(next);
    scroller.current?.scrollTo({ top: 0 });
  }

  const weightText = (e: PresetRow) => typed[e.id] ?? (e.weightKg === null ? "" : String(e.weightKg));

  function saveWeight(e: PresetRow) {
    const weight = parseNumber(weightText(e));
    if (Number.isNaN(weight)) toast.error(`Check the weight for ${e.name}`);
    else if (weight !== e.weightKg) runWeight(() => setPresetWeight(e.id, weight));
  }

  /** Logs the preset as it stands. */
  function markDone(done: GymWorkout) {
    const list = done.exercises.map((e) => ({ ...e, weightKg: parseNumber(weightText(e)) }));
    const open = list.find((e) => e.weightKg === null || Number.isNaN(e.weightKg));
    if (open) {
      toast.error(`Fill in the weight for ${open.name}. Use 0 for bodyweight`);
      return;
    }
    runMark(async () => {
      const result = await saveWorkout(
        {
          workout: { id: done.id },
          date: todayLocal(),
          startTime: null,
          durationMin: null,
          exercises: list.map(({ name, equipment, sets, reps, weightKg }) => ({
            name,
            equipment,
            sets: Array.from({ length: sets }, () => ({ weightKg: weightKg!, reps })),
          })),
        },
        false,
      );
      if (!result.ok) return result;
      const { sessionId, tickedBlock } = result.data;
      if (sessionId === null) return { ok: false, error: `${done.name} is already done today` };
      setPickedId(null);
      toast.success(tickedBlock ? `${done.name} done, and ticked off in your plan` : `${done.name} done`, {
        action: { label: "Undo", onClick: () => runMark(() => deleteSession(sessionId)) },
      });
      return { ok: true, data: undefined };
    });
  }

  function read(list: FileList | null) {
    if (!list?.length) return;
    const picked = [...list];
    startReading(async () => {
      try {
        const form = new FormData();
        for (const image of await Promise.all(picked.map(shrinkImage))) form.append("image", image, "screenshot.jpg");
        const result = await scanWorkout(form);
        if (!result.ok) toast.error(result.error);
        else open(draftFromScan(result.data, workouts, workout?.id ?? null, today));
      } catch {
        toast.error("Couldn't send the screenshots. Try again");
      }
    });
  }

  if (draft) {
    return (
      <SheetPage
        scrollerRef={scroller}
        hero={
          <HeroText
            title="Check your workout"
            detail={draft.totals ? "Read from your screenshots" : "Fill in what you did"}
          />
        }
      >
        <WorkoutReview
          initial={draft}
          workouts={workouts}
          today={today}
          onClose={(saved) => {
            setDraft(null);
            // Back to whatever is next now.
            if (saved) setPickedId(null);
            scroller.current?.scrollTo({ top: 0 });
          }}
        />
      </SheetPage>
    );
  }

  if (editing && workout) {
    return (
      <SheetPage
        scrollerRef={scroller}
        hero={<HeroText title={`Edit ${workout.name}`} detail="Past workouts stay as they were" />}
      >
        <PresetEditor
          workout={workout}
          onClose={() => {
            setEditing(false);
            scroller.current?.scrollTo({ top: 0 });
          }}
        />
      </SheetPage>
    );
  }

  const doneToday = workout?.lastDate === today;

  return (
    <SheetPage
      scrollerRef={scroller}
      hero={
        <HeroText
          title={workout?.name ?? "No workouts yet"}
          detail={
            reading
              ? "Reading your screenshots. This can take up to a minute"
              : workout && [workout.id === nextId && "Next up", lastText(workout, today)].filter(Boolean).join(". ")
          }
        >
          {workout && (
            <>
              <button
                type="button"
                className={sheetButton()}
                disabled={reading}
                onClick={() => open(draftFromWorkout(workout, today))}
              >
                Log with changes
              </button>
              <button
                type="button"
                className={cn(sheetButton({ main: true }), "disabled:opacity-60")}
                disabled={marking || reading || doneToday}
                onClick={() => markDone(workout)}
              >
                {doneToday ? "Done today" : "Mark done"}
              </button>
            </>
          )}
          <input
            ref={files}
            type="file"
            accept="image/*"
            multiple
            hidden
            aria-label="Workout screenshots"
            onChange={(e) => {
              read(e.target.files);
              // So the same screenshots can be picked again.
              e.target.value = "";
            }}
          />
        </HeroText>
      }
      aside={<Workouts workouts={workouts} current={workout?.id ?? null} nextId={nextId} onPick={setPickedId} />}
    >
      {workout && (
        <>
          <div className="flex min-h-11 items-center justify-between">
            <h2 className={HEADING}>Exercises</h2>
            <Button
              type="button"
              variant="ghost"
              className={cn(BUTTON, "-mr-3 text-field-muted")}
              onClick={() => {
                setEditing(true);
                scroller.current?.scrollTo({ top: 0 });
              }}
            >
              <Pencil aria-hidden />
              Edit
            </Button>
          </div>
          <ul>
            {workout.exercises.map((e) => (
              <li key={e.id} className="flex items-center gap-3 border-b border-field-line py-3 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <b className="block text-[16px] leading-[1.4] font-[550]">
                    {e.name}
                    {e.equipment && <span className="font-normal text-field-muted"> {e.equipment}</span>}
                  </b>
                  <p className="text-[15px] leading-[1.5]">
                    {e.sets} × {e.reps}
                  </p>
                  {e.last && (
                    <small className="block text-[14px] leading-[1.4] text-field-muted">
                      {formatDayMonth(e.last.date)}: {formatSets(e.last.sets)}
                    </small>
                  )}
                </div>
                <label className="flex flex-none items-center gap-2 text-[15px] text-field-muted">
                  <Input
                    inputMode="decimal"
                    className={cn(CONTROL, "w-20 text-right font-[550] text-field-ink")}
                    aria-label={`${e.name}, kg (0 for bodyweight)`}
                    value={weightText(e)}
                    onChange={(ev) => setTyped((t) => ({ ...t, [e.id]: ev.target.value }))}
                    onFocus={(ev) => ev.target.select()}
                    onBlur={() => saveWeight(e)}
                    onKeyDown={(ev) => ev.key === "Enter" && ev.currentTarget.blur()}
                  />
                  kg
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-7 flex min-h-11 items-center justify-between">
        <h2 className={HEADING}>History</h2>
        {canImport && (
          <Button
            type="button"
            variant="ghost"
            className={cn(BUTTON, "-mr-3 text-field-muted")}
            disabled={reading}
            onClick={() => files.current?.click()}
          >
            <ImageUp aria-hidden />
            {reading ? "Reading…" : "Import screenshots"}
          </Button>
        )}
      </div>
      {sessions.length === 0 ? (
        <p className="text-[15px] text-field-muted">
          Workouts you finish show up here.
        </p>
      ) : (
        <ul>
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s} />
          ))}
        </ul>
      )}
    </SheetPage>
  );
}

function lastText(workout: GymWorkout, today: string) {
  return workout.lastDate ? `Last done ${dayText(workout.lastDate, today)}` : "Not done yet";
}

/** Every workout: tap one to see it, tick it to put it in the rotation. */
function Workouts({
  workouts,
  current,
  nextId,
  onPick,
}: {
  workouts: GymWorkout[];
  current: number | null;
  nextId: number | null;
  onPick: (id: number) => void;
}) {
  const [, run] = useAction();
  const [shown, setShown] = useOptimistic(workouts, (list, change: { id: number; inRotation: boolean }) =>
    list.map((w) => (w.id === change.id ? { ...w, ...change } : w)),
  );
  return (
    <div className="mt-7 md:mt-2.5 md:max-[1081px]:group-data-[sidebar=true]/sheet:mt-7">
      <h3 className="text-[15px] font-[550]">Workouts</h3>
      <p className="mb-1.5 text-[14px] text-field-muted">Ticked ones take turns.</p>
      <ul>
        {shown.map((w) => (
          <li key={w.id} className="flex min-h-12 items-center border-b border-field-line last:border-b-0">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-baseline gap-2 self-stretch py-3 text-left"
              aria-pressed={w.id === current}
              onClick={() => onPick(w.id)}
            >
              <span className={cn("truncate text-[15px]", w.id === current && "font-[550]")}>{w.name}</span>
              {w.id === nextId && <small className="text-[14px] text-field-muted">Next</small>}
            </button>
            <label className="flex size-11 cursor-pointer items-center justify-end">
              <Checkbox
                className="[&_svg]:size-[18px]"
                checked={w.inRotation}
                onCheckedChange={(v) =>
                  run(() => {
                    setShown({ id: w.id, inRotation: v === true });
                    return setInRotation(w.id, v === true);
                  })
                }
                aria-label={`${w.name} takes turns`}
              />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SessionRow({ session }: { session: GymSession }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, run] = useAction();
  const sum = sumSets(session.exercises);
  return (
    <li className="border-b border-field-line last:border-b-0">
      <button
        type="button"
        className="flex min-h-16 w-full items-center gap-3.5 py-[9px] text-left"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setConfirming(false);
        }}
      >
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[16px] leading-[1.4] font-[550]">{session.name}</b>
          <small className="block truncate text-[14px] leading-[1.4] text-field-muted">
            {[
              session.durationMin && formatDuration(session.durationMin),
              `${sum.sets} ${sum.sets === 1 ? "set" : "sets"}`,
              sum.weightKg > 0 && `${Math.round(sum.weightKg).toLocaleString("en-GB")} kg`,
            ]
              .filter(Boolean)
              .join(", ")}
          </small>
        </span>
        <time dateTime={session.date} className="text-[15px] font-medium">
          {formatWeekdayShort(session.date)} {formatDayMonth(session.date)}
        </time>
        <ChevronDown
          aria-hidden
          className={cn("size-5 text-field-muted transition-transform duration-field-press", open && "rotate-180")}
        />
      </button>
      {open && (
        <div className="grid gap-3 pb-5">
          <dl className="grid gap-2.5">
            {session.exercises.map((e) => (
              <div key={e.exerciseId}>
                <dt className="text-[14px] text-field-muted">
                  {e.name}
                  {e.equipment && `, ${e.equipment}`}
                </dt>
                <dd className="text-[15px]">{formatSets(e.sets)}</dd>
              </div>
            ))}
          </dl>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={confirming ? "destructive" : "outline"}
              className={BUTTON}
              disabled={pending}
              onClick={() => (confirming ? run(() => deleteSession(session.id)) : setConfirming(true))}
            >
              {confirming ? "Delete this workout?" : "Delete"}
            </Button>
            {confirming && (
              <Button type="button" variant="ghost" className={BUTTON} onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

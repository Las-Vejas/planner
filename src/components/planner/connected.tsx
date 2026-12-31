import { ArrowUpRight } from "lucide-react";
import type { Connection, Connections, CardsNow, Exam, StudyNow } from "@/lib/connections";
import { diffDays, formatLong, timeLocal, todayLocal } from "@/lib/dates";

/** Keeps the room for an answer that is still on its way, so nothing below it jumps. */
const BLANK = "\u00a0";

export type Connected = { study: boolean; recall: boolean };

/** The next exam from Study and the cards due in Recall. Apps that aren't set up are left out. */
export function ConnectedItems({ on, now, today }: { on: Connected; now: Connections | null; today: string }) {
  return (
    <>
      {on.study && <NextExam study={now?.study} today={today} />}
      {on.recall && <CardsDue recall={now?.recall} />}
    </>
  );
}

function NextExam({ study, today }: { study?: Connection<StudyNow>; today: string }) {
  if (!study) return <Item title="Next exam" big={BLANK} note={<>{BLANK}<br />{BLANK}</>} />;
  if (study.state !== "ok") return <Item title="Next exam" note={problem("Study", study)} />;
  const { exam } = study.data;
  if (!exam) return <Item title="Next exam" note="None coming up" href={`${study.url}/tests`} app="Study" />;
  const date = todayLocal(new Date(exam.startsAt));
  return (
    <Item
      title={exam.school ? "Next test" : "Next exam"}
      big={inDays(diffDays(today, date))}
      note={
        <>
          {examName(exam)}
          <br />
          {formatLong(date)}, {timeLocal(new Date(exam.startsAt))}
        </>
      }
      href={`${study.url}/tests`}
      app="Study"
    />
  );
}

function CardsDue({ recall }: { recall?: Connection<CardsNow> }) {
  if (!recall) return <Item title="Cards due" big={BLANK} note={BLANK} />;
  if (recall.state !== "ok") return <Item title="Cards due" note={problem("Recall", recall)} />;
  const { due, fresh } = recall.data;
  return (
    <Item
      title="Cards due"
      big={due ? String(due) : undefined}
      note={due ? (fresh ? `${fresh} of them new` : "All seen before") : "All caught up"}
      href={due ? `${recall.url}/study/all` : recall.url}
      app="Recall"
    />
  );
}

function Item({
  title,
  big,
  note,
  href,
  app,
}: {
  title: string;
  big?: string;
  note: React.ReactNode;
  href?: string;
  app?: string;
}) {
  const inside = (
    <>
      <h3 className="mb-2.5 flex items-center gap-1 text-[15px] font-[550]">
        {title}
        {app && (
          <>
            <ArrowUpRight aria-hidden className="size-4 text-field-muted" />
            <span className="sr-only">in {app}</span>
          </>
        )}
      </h3>
      {big && <strong className="block text-[24px] leading-[1.15] font-medium tracking-[-0.03em]">{big}</strong>}
      <p className="text-[14px] text-field-muted">{note}</p>
    </>
  );
  return (
    <div className="min-w-0 flex-1 md:mt-7">
      {href ? (
        <a href={href} className="block">
          {inside}
        </a>
      ) : (
        inside
      )}
    </div>
  );
}

function problem(app: string, connection: Connection<unknown>) {
  return connection.state === "refused" ? `${app} needs a new token` : `Can’t reach ${app}`;
}

/** Titles in Study often name the subject already. */
function examName({ title, subject }: Exam) {
  return title.toLowerCase().includes(subject.toLowerCase()) ? title : `${subject}, ${title}`;
}

const inDays = (days: number) => (days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`);

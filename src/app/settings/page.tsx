import { io } from "next/cache";
import { Download } from "lucide-react";
import { HeroText } from "@las-vejas/field/sheet";
import { SheetPage } from "@las-vejas/field/sheet";
import { BUTTON } from "@/components/settings/parts";
import { HabitsEditor } from "@/components/settings/habits-editor";
import { SubjectsEditor } from "@/components/settings/subjects-editor";
import { TemplateEditor } from "@/components/settings/template-editor";
import { Button } from "@/components/ui/button";
import { formatLong, todayLocal } from "@/lib/dates";
import { getHabits } from "@/server/habit-queries";
import { getSubjectsWithExams, getTemplates } from "@/server/queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function SettingsPage() {
  await io();
  const [subjects, templates, habits] = await Promise.all([getSubjectsWithExams(), getTemplates(), getHabits()]);
  const today = todayLocal();

  return (
    <SheetPage hero={<HeroText title="Settings" detail={nextExam(subjects, today)} />}>
      <div className="@container">
        <Section title="Subjects and exams">
          <SubjectsEditor subjects={subjects} today={today} />
        </Section>
        <Section
          title="Habits"
          description="Tick them off on Today. A streak only breaks when you miss a day the habit is due."
        >
          <HabitsEditor habits={habits} />
        </Section>
        <Section
          title="Plan templates"
          description="Used when you generate a plan. Subject 1 is the subject with the least time so far, Subject 2 the next one."
        >
          <TemplateEditor templates={templates} />
        </Section>
        <Section title="Data" description="Everything in Planner, as one JSON file.">
          <Button asChild variant="outline" className={BUTTON}>
            <a href="/api/export" download>
              <Download aria-hidden />
              Export all data
            </a>
          </Button>
        </Section>
      </div>
    </SheetPage>
  );
}

/** The section's name goes beside its content once there is room for both. */
function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-field-line pt-7 pb-8 first:pt-1 last:border-b-0 @2xl:grid @2xl:grid-cols-[200px_minmax(0,680px)] @2xl:gap-10">
      <div className="mb-3 @2xl:mb-0 @2xl:pt-2.5">
        <h2 className="text-[17px] font-[550] tracking-[-0.015em]">{title}</h2>
        {description && <p className="mt-1 text-[14px] text-field-muted">{description}</p>}
      </div>
      <div className="@container min-w-0">{children}</div>
    </section>
  );
}

function nextExam(subjects: Awaited<ReturnType<typeof getSubjectsWithExams>>, today: string) {
  const [next] = subjects
    .flatMap((s) => s.exams.map((e) => ({ name: s.name, date: e.date })))
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!next) return "No exams coming up";
  return `Next exam: ${next.name}, ${next.date === today ? "today" : formatLong(next.date)}`;
}

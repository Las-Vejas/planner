import { Suspense } from "react";
import { io } from "next/cache";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { SubjectsEditor } from "@/components/settings/subjects-editor";
import { TemplateEditor } from "@/components/settings/template-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { getSubjectsWithExams, getTemplates } from "@/server/queries";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-8">
        <Section title="Subjects & exams">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Subjects />
          </Suspense>
        </Section>
        <Section
          title="Plan templates"
          description="Used by Generate plan. Subject 1 gets the subject with the least time so far, Subject 2 the next one."
        >
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Templates />
          </Suspense>
        </Section>
        <Section title="Data">
          <a
            href="/api/export"
            download
            className="inline-flex h-11 items-center gap-2 rounded-md border px-4 text-sm font-medium hover:bg-accent"
          >
            <Download className="size-4" />
            Export all data (JSON)
          </a>
        </Section>
      </div>
    </>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

async function Subjects() {
  await io();
  return <SubjectsEditor subjects={await getSubjectsWithExams()} />;
}

async function Templates() {
  await io();
  return <TemplateEditor templates={await getTemplates()} />;
}

import { Suspense } from "react";
import { io } from "next/cache";
import { PageHeader } from "@/components/layout/page-header";
import { DateStrip } from "@/components/planner/date-strip";
import { DaySkeleton } from "@/components/planner/day-skeleton";
import { DayView } from "@/components/planner/day-view";
import { GenerateDialog } from "@/components/planner/generate-dialog";
import { addDays, dateRange, isDateString, todayLocal } from "@/lib/dates";
import { getDayTypesInRange, getDayViewData } from "@/server/queries";

export default function PlanPage({ searchParams }: PageProps<"/plan">) {
  return (
    <>
      <PageHeader title="Plan">
        <GenerateDialog />
      </PageHeader>
      <Suspense fallback={<DaySkeleton />}>
        <PlanContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function PlanContent({ searchParams }: Pick<PageProps<"/plan">, "searchParams">) {
  const { date: param } = await searchParams;
  await io();
  const today = todayLocal();
  const date = isDateString(param) ? param : today;

  const from = addDays(date, -14);
  const to = addDays(date, 42);
  const [types, data] = await Promise.all([getDayTypesInRange(from, to), getDayViewData(date, today)]);

  return (
    <div className="grid gap-5">
      <DateStrip dates={dateRange(from, to)} selected={date} today={today} types={types} />
      <DayView key={date} data={data} />
    </div>
  );
}

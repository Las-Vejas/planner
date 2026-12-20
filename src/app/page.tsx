import { Suspense } from "react";
import { io } from "next/cache";
import { PageHeader } from "@/components/layout/page-header";
import { DaySkeleton } from "@/components/planner/day-skeleton";
import { DayView } from "@/components/planner/day-view";
import { todayLocal } from "@/lib/dates";
import { getDayViewData } from "@/server/queries";

export default function TodayPage() {
  return (
    <>
      <PageHeader title="Today" />
      <Suspense fallback={<DaySkeleton />}>
        <TodayContent />
      </Suspense>
    </>
  );
}

async function TodayContent() {
  await io();
  const today = todayLocal();
  const data = await getDayViewData(today, today);
  return <DayView key={today} data={data} />;
}

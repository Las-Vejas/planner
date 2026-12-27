import { Suspense } from "react";
import type { Viewport } from "next";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { TodayView } from "@/components/planner/today-view";
import { Sheet, SheetApp, SheetHero, SheetScroller } from "@/components/sheet/sheet";
import { SIDEBAR_COOKIE } from "@/components/sheet/sidebar-cookie";
import { todayLocal } from "@/lib/dates";
import { getDayViewData } from "@/server/queries";

export const viewport: Viewport = { themeColor: "#00bcff" };

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayContent />
    </Suspense>
  );
}

async function TodayContent() {
  await io();
  const now = new Date();
  const today = todayLocal(now);
  const [data, jar] = await Promise.all([getDayViewData(today, today), cookies()]);
  return (
    <TodayView key={today} data={data} serverNow={now.getTime()} sidebar={jar.get(SIDEBAR_COOKIE)?.value === "1"} />
  );
}

function TodaySkeleton() {
  return (
    <SheetApp aria-busy="true">
      <SheetScroller>
        <SheetHero />
        <Sheet />
      </SheetScroller>
    </SheetApp>
  );
}

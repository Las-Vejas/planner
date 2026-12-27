import { io } from "next/cache";
import { TodayView } from "@/components/planner/today-view";
import { todayLocal } from "@/lib/dates";
import { getDayViewData } from "@/server/queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function TodayPage() {
  await io();
  const now = new Date();
  const today = todayLocal(now);
  return <TodayView key={today} data={await getDayViewData(today, today)} serverNow={now.getTime()} />;
}

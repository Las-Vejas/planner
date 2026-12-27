import { io } from "next/cache";
import { cookies } from "next/headers";
import { DayView } from "@/components/planner/day-view";
import { MONTH_COOKIE } from "@/components/planner/month-cookie";
import { addDays, isDateString, todayLocal } from "@/lib/dates";
import { getDayTypesInRange, getDayViewData } from "@/server/queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const { date: param } = await searchParams;
  await io();
  const today = todayLocal();
  const date = isDateString(param) ? param : today;

  // Covers every week and month the calendar can show from here.
  const [types, data, jar] = await Promise.all([
    getDayTypesInRange(addDays(date, -400), addDays(date, 400)),
    getDayViewData(date, today),
    cookies(),
  ]);

  return <DayView key={date} data={data} today={today} types={types} month={jar.get(MONTH_COOKIE)?.value === "1"} />;
}

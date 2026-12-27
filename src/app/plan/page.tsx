import { io } from "next/cache";
import { DayView } from "@/components/planner/day-view";
import { addDays, dateRange, isDateString, todayLocal } from "@/lib/dates";
import { getDayTypesInRange, getDayViewData } from "@/server/queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const { date: param } = await searchParams;
  await io();
  const today = todayLocal();
  const date = isDateString(param) ? param : today;

  // Enough days on both sides to centre any date you can see on a wide screen.
  const from = addDays(date, -28);
  const to = addDays(date, 42);
  const [types, data] = await Promise.all([getDayTypesInRange(from, to), getDayViewData(date, today)]);

  return <DayView key={date} data={data} today={today} dates={dateRange(from, to)} types={types} />;
}

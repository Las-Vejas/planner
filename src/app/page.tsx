import { io } from "next/cache";
import { TodayView } from "@/components/planner/today-view";
import { todayLocal } from "@/lib/dates";
import { isConnected } from "@/server/connections";
import { countDrinks } from "@/server/drink-queries";
import { getHabitsForDay } from "@/server/habit-queries";
import { getDayViewData } from "@/server/queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function TodayPage() {
  await io();
  const now = new Date();
  const today = todayLocal(now);
  const [data, habits, drinks] = await Promise.all([
    getDayViewData(today, today),
    getHabitsForDay(today),
    countDrinks(today),
  ]);
  return (
    <TodayView
      key={today}
      data={data}
      habits={habits}
      drinks={drinks}
      connected={{ study: isConnected("study"), recall: isConnected("recall") }}
      serverNow={now.getTime()}
    />
  );
}

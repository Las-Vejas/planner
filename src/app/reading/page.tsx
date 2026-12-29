import { io } from "next/cache";
import { ReadingView } from "@/components/reading/reading-view";
import { todayLocal } from "@/lib/dates";
import { getReadingData } from "@/server/reading-queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function ReadingPage() {
  await io();
  return <ReadingView {...await getReadingData()} today={todayLocal()} />;
}

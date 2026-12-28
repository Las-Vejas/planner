import { io } from "next/cache";
import { GymView } from "@/components/gym/gym-view";
import { todayLocal } from "@/lib/dates";
import { getGymData } from "@/server/gym-queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function GymPage() {
  await io();
  // Importing needs a Claude API key. Without one, the button isn't shown.
  return (
    <GymView data={await getGymData()} today={todayLocal()} canImport={Boolean(process.env.ANTHROPIC_API_KEY)} />
  );
}

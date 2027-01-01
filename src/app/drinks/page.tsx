import { io } from "next/cache";
import { DrinksView } from "@/components/drinks/drinks-view";
import { todayLocal } from "@/lib/dates";
import { getDrinks } from "@/server/drink-queries";

/** Keep the previous page up until this one is ready, so the two can dissolve into each other. */
export const instant = false;

export default async function DrinksPage() {
  await io();
  return <DrinksView drinks={await getDrinks()} today={todayLocal()} />;
}

"use client";

import { usePathname, useRouter } from "next/navigation";
import { SheetShell } from "@las-vejas/field/sheet";
import { ActivityIcon } from "@/components/planner/activity-icon";
import { addDays, formatDayMonth, formatWeekdayShort, todayLocal } from "@/lib/dates";
import { searchBlocks } from "@/server/search-actions";
import { SETTINGS, TAB_ITEMS } from "./nav-items";

function dayLabel(date: string) {
  const today = todayLocal();
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  return `${formatWeekdayShort(date)} ${formatDayMonth(date)}`;
}

export function AppShell({ sidebar, children }: { sidebar: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const reading = usePathname() === "/reading";
  return (
    <SheetShell
      name="Planner"
      pages={TAB_ITEMS}
      settings={SETTINGS}
      add={{ label: reading ? "Add book" : "Add block", on: ["/", "/plan", "/reading"] }}
      search={{
        place: "your plan",
        find: searchBlocks,
        show: (hit) => ({
          key: hit.id,
          title: hit.label,
          note: hit.note,
          detail: `${dayLabel(hit.date)}, ${hit.startTime}`,
          icon: <ActivityIcon kind={hit.kind} />,
        }),
        open: (hit) => router.push(`/plan?date=${hit.date}`),
      }}
      sidebar={sidebar}
    >
      {children}
    </SheetShell>
  );
}

import { BookOpen, CalendarDays, Dumbbell, House, Music, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

/** Bottom tab bar on phones. */
export const TAB_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: House },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/gym", label: "Gym", icon: Dumbbell },
  { href: "/piano", label: "Piano", icon: Music },
  { href: "/reading", label: "Reading", icon: BookOpen },
];

/** Sidebar on desktop also lists Settings. */
export const SIDEBAR_ITEMS: NavItem[] = [...TAB_ITEMS, { href: "/settings", label: "Settings", icon: Settings }];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

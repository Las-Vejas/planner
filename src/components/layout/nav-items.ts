import { BookOpen, CalendarDays, CupSoda, Dumbbell, House, Music, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

/** Bottom tab bar on phones. */
export const TAB_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: House },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/gym", label: "Gym", icon: Dumbbell },
  { href: "/piano", label: "Piano", icon: Music },
  { href: "/reading", label: "Reading", icon: BookOpen },
  { href: "/drinks", label: "Drinks", icon: CupSoda },
];

export const SETTINGS: NavItem = { href: "/settings", label: "Settings", icon: Settings };

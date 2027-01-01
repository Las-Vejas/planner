import { BookOpen, CalendarDays, Dumbbell, House, Music, Settings } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { MonsterIcon } from "@/components/drinks/drink-icon";

export type NavItem = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

/** Bottom tab bar on phones. */
export const TAB_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: House },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/gym", label: "Gym", icon: Dumbbell },
  { href: "/piano", label: "Piano", icon: Music },
  { href: "/reading", label: "Reading", icon: BookOpen },
  { href: "/drinks", label: "Drinks", icon: MonsterIcon },
];

export const SETTINGS: NavItem = { href: "/settings", label: "Settings", icon: Settings };

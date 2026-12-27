"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { isActive, SIDEBAR_ITEMS, TAB_ITEMS } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";
import { FADES } from "./sheet";

const LINK = "relative isolate flex flex-none items-center rounded-[11px] px-[11px] text-[15px] font-medium whitespace-nowrap";

/** Lights up the link you clicked while its page loads. */
export function Opening({ className }: { className: string }) {
  const { pending } = useLinkStatus();
  return pending && <span aria-hidden className={cn("absolute inset-0 rounded-[inherit]", className)} />;
}

/** Tabs in the top bar. All but the current one shrink to icons when search needs the room. */
export function SheetTabs({ hidden }: { hidden: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={cn("hidden gap-0.5 md:flex", FADES)} aria-label="Pages" inert={hidden}>
      {TAB_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(LINK, "h-[38px]", active ? "bg-field-on-accent/13" : "hover:bg-field-on-accent/8")}
            aria-label={label}
            aria-current={active ? "page" : undefined}
          >
            {!active && <Opening className="bg-field-on-accent/13" />}
            <Icon aria-hidden />
            <span
              className={cn(
                "max-w-[120px] overflow-hidden pl-2 [transition:max-width_460ms_var(--field-motion-ease),padding_460ms_var(--field-motion-ease),opacity_200ms]",
                !active &&
                  "max-[1081px]:group-data-[search=true]/sheet:max-w-0 max-[1081px]:group-data-[search=true]/sheet:pl-0 max-[1081px]:group-data-[search=true]/sheet:opacity-0",
              )}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SheetSidebar({ open }: { open: boolean }) {
  const pathname = usePathname();
  return (
    <nav
      className="absolute top-2 bottom-0 left-2 z-2 hidden w-52 flex-col gap-0.5 rounded-t-(--sheet-radius) bg-field-sheet px-2 pt-[58px] pb-3 [transition:translate_560ms_var(--field-motion-ease),visibility_0s] md:flex inert:invisible inert:-translate-x-[calc(100%+12px)] inert:[transition-delay:0s,560ms]"
      aria-label="Pages"
      inert={!open}
    >
      {SIDEBAR_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              LINK,
              "h-10 last:mt-auto hover:bg-field-sunk",
              active ? "bg-field-sunk text-field-ink" : "text-field-muted",
            )}
            aria-label={label}
            aria-current={active ? "page" : undefined}
          >
            {!active && <Opening className="-z-1 bg-field-sunk" />}
            <Icon aria-hidden className={active ? "text-field-accent-text" : undefined} />
            <span className="max-w-[120px] overflow-hidden pl-2">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

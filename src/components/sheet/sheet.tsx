import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The app's colour, which everything else sits on. `data-mode`, `data-sidebar` and `data-search` move the sheet. */
export function SheetApp({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "sheet-app group/sheet @container/sheet fixed inset-0 overflow-hidden text-field-on-accent",
        className,
      )}
      {...props}
    />
  );
}

/** Holds the hero and the sheet. The sheet scrolls up over the hero. */
export function SheetScroller(props: ComponentProps<"div">) {
  return (
    <div
      className="no-scrollbar absolute top-(--sheet-bar) right-0 bottom-0 left-(--sheet-left) overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-(--sheet-radius) transition-[left] duration-560 ease-field [container-type:size] group-data-[mode=focus]/sheet:overflow-hidden md:right-2"
      {...props}
    />
  );
}

export function SheetHero(props: ComponentProps<"div">) {
  return (
    <div
      className="sticky top-0 h-(--sheet-hero) overflow-hidden transition-[height] duration-560 ease-field"
      {...props}
    />
  );
}

export function Sheet(props: ComponentProps<"main">) {
  return (
    <main
      className="relative z-1 min-h-[calc(100cqh-var(--sheet-hero))] rounded-t-(--sheet-radius) bg-field-sheet text-field-ink shadow-(--sheet-shadow) transition-[translate,min-height] duration-560 ease-field group-data-[mode=focus]/sheet:translate-y-[calc(100cqh-var(--sheet-hero)-var(--sheet-peek))]"
      {...props}
    />
  );
}

/** What sits on the colour: a title, a line about it, and its buttons. */
export function HeroText({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div>
        <h1 className="line-clamp-2 pb-[0.08em] text-[34px] leading-[1.08] font-medium tracking-[-0.036em] text-balance md:text-[length:clamp(32px,4.2cqi,46px)]">
          {title}
        </h1>
        {detail && <p className="mt-1.5 line-clamp-1 text-[16px]">{detail}</p>}
      </div>
      {children && <div className="mt-[18px] flex gap-2 md:mt-0 md:flex-none">{children}</div>}
    </>
  );
}

/** Buttons that sit on the colour. At most one per screen is `main`. */
export function sheetButton({ main, icon }: { main?: boolean; icon?: boolean } = {}) {
  return cn(
    "inline-flex h-[46px] items-center justify-center gap-2 rounded-field-control text-[15px] font-[550] whitespace-nowrap transition-transform duration-field-press ease-[ease] active:scale-97 md:h-11",
    main ? "bg-field-on-accent text-white" : "bg-field-on-accent/12",
    icon ? "w-[46px]" : "px-[18px]",
  );
}

export const SHEET_ICON =
  "grid size-11 flex-none place-items-center rounded-field-small transition-[color] duration-200 ease-[ease]";

/** An icon button in the top bar: smaller on wide screens. */
export const BAR_ICON = "md:size-[38px] md:hover:bg-field-on-accent/8";

/** Fades out when `inert`, then stops being there at all. */
export const FADES =
  "[transition:opacity_200ms,visibility_0s] inert:invisible inert:opacity-0 inert:[transition-delay:0s,200ms]";

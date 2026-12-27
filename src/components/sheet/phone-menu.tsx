"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, Plus } from "lucide-react";
import { isActive, SIDEBAR_ITEMS } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";

const PLACES = SIDEBAR_ITEMS.slice(0, 3);
const REST = SIDEBAR_ITEMS.slice(3);

const BOTTOM = "bottom-[max(16px,calc(env(safe-area-inset-bottom)-8px))]";
const SLOT = "flex h-12 min-w-12 items-center justify-center gap-2 rounded-3xl text-[15px] font-semibold";

/** The floating menu on phones: a pill of pages, "More" for the rest, and a round button for adding a block. */
export function PhoneMenu({ hidden, onAdd }: { hidden: boolean; onAdd: () => void }) {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const [pill, setPill] = useState(230);
  const pillRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!more) return;
    gridRef.current?.querySelector("a")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMore(false);
      moreRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [more]);

  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-x-4 z-4 flex justify-between text-field-ink *:pointer-events-auto md:hidden [&_svg]:size-[22px]",
          "[transition:opacity_200ms,translate_460ms_var(--field-motion-ease),visibility_0s] inert:invisible inert:translate-y-6 inert:opacity-0 inert:[transition-delay:0s,0s,460ms]",
          BOTTOM,
        )}
        inert={hidden || more}
      >
        <div
          className="flex gap-0.5 rounded-[29px] bg-field-raised p-[5px] shadow-[0_0_0_1px_var(--field-line),0_8px_24px_-6px_oklch(0.2_0.03_232.661/0.25)]"
          ref={pillRef}
        >
          {PLACES.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(SLOT, active ? "bg-field-sunk px-4 text-field-ink" : "text-field-muted")}
                aria-label={label}
                aria-current={active ? "page" : undefined}
              >
                <Icon aria-hidden />
                {active && label}
              </Link>
            );
          })}
          <button
            ref={moreRef}
            type="button"
            className={cn(SLOT, "text-field-muted")}
            aria-label="More pages"
            aria-expanded={more}
            onClick={() => {
              setPill(pillRef.current?.offsetWidth ?? 230);
              setMore(true);
            }}
          >
            <Ellipsis aria-hidden />
          </button>
        </div>
        <button
          type="button"
          className="grid size-[58px] place-items-center rounded-full bg-field-accent text-field-on-accent shadow-[0_8px_24px_-6px_oklch(0.2_0.03_232.661/0.35)] transition-transform duration-field-press ease-[ease] active:scale-95"
          aria-label="Add block"
          onClick={onAdd}
        >
          <Plus aria-hidden />
        </button>
      </div>

      <button
        type="button"
        className="absolute inset-0 z-4 bg-[oklch(0.15_0.02_240/0.4)] [transition:opacity_300ms,visibility_0s] md:hidden inert:invisible inert:opacity-0 inert:[transition-delay:0s,300ms]"
        aria-label="Close menu"
        inert={!more}
        onClick={() => setMore(false)}
      />
      <nav
        ref={gridRef}
        className={cn(
          "sheet-more absolute left-4 z-5 grid w-[calc(100%-32px)] grid-cols-3 gap-1.5 rounded-[29px] bg-field-raised p-3 text-field-ink md:hidden",
          BOTTOM,
        )}
        aria-label="More pages"
        inert={!more}
        style={{ "--pill": `${pill}px` } as React.CSSProperties}
      >
        {REST.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="grid h-21 place-content-center justify-items-center gap-2 rounded-[20px] text-[14px] font-medium active:bg-field-sunk"
          >
            <Icon aria-hidden className="size-[22px]" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

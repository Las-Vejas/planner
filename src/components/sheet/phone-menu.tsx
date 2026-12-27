"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, Plus } from "lucide-react";
import { isActive, SIDEBAR_ITEMS } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";
import { Opening } from "./sheet-nav";

const PLACES = SIDEBAR_ITEMS.slice(0, 3);
const REST = SIDEBAR_ITEMS.slice(3);

const BOTTOM = "bottom-[max(16px,calc(env(safe-area-inset-bottom)-8px))]";
const SLOT =
  "relative isolate flex h-12 min-w-12 items-center justify-center rounded-3xl px-[13px] text-[15px] font-semibold text-field-muted transition-[background-color,color] duration-field-move ease-field";
const SLOT_ACTIVE = "bg-field-sunk text-field-ink";

/** Opens to its own width, so the highlight glides from page to page. */
function SlotLabel({ show, children }: { show: boolean; children?: React.ReactNode }) {
  return (
    <span
      className={cn(
        "grid transition-[grid-template-columns,opacity] duration-field-move ease-field",
        show ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0",
      )}
    >
      <span className="overflow-hidden whitespace-nowrap">
        <span className="pr-1 pl-2">{children}</span>
      </span>
    </span>
  );
}

/** The floating menu on phones: a pill of pages, "More" for the rest, and a round button on pages where you can add. */
export function PhoneMenu({ hidden, onAdd }: { hidden: boolean; onAdd?: () => void }) {
  const pathname = usePathname();
  const current = REST.find((item) => isActive(pathname, item.href));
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
          "[view-transition-name:sheet-menu] pointer-events-none absolute inset-x-4 z-4 flex justify-between text-field-ink *:pointer-events-auto md:hidden [&_svg]:size-[22px]",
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
                className={cn(SLOT, active && SLOT_ACTIVE)}
                aria-label={label}
                aria-current={active ? "page" : undefined}
              >
                {!active && <Opening className="-z-1 bg-field-sunk" />}
                <Icon aria-hidden />
                <SlotLabel show={active}>{label}</SlotLabel>
              </Link>
            );
          })}
          <button
            ref={moreRef}
            type="button"
            className={cn(SLOT, current && SLOT_ACTIVE)}
            aria-label="More pages"
            aria-expanded={more}
            onClick={() => {
              setPill(pillRef.current?.offsetWidth ?? 230);
              setMore(true);
            }}
          >
            {current ? <current.icon aria-hidden /> : <Ellipsis aria-hidden />}
            <SlotLabel show={Boolean(current)}>{current?.label}</SlotLabel>
          </button>
        </div>
        {onAdd && (
          <button
            type="button"
            className="grid size-[58px] place-items-center rounded-full bg-field-accent text-field-on-accent shadow-[0_8px_24px_-6px_oklch(0.2_0.03_232.661/0.35)] transition-transform duration-field-press ease-[ease] active:scale-95"
            aria-label="Add block"
            onClick={onAdd}
          >
            <Plus aria-hidden />
          </button>
        )}
      </div>

      <button
        type="button"
        className="[view-transition-name:sheet-backdrop] absolute inset-0 z-4 bg-[oklch(0.15_0.02_240/0.4)] [transition:opacity_300ms,visibility_0s] md:hidden inert:invisible inert:opacity-0 inert:[transition-delay:0s,300ms]"
        aria-label="Close menu"
        inert={!more}
        onClick={() => setMore(false)}
      />
      <nav
        ref={gridRef}
        className={cn(
          "sheet-more [view-transition-name:sheet-more] absolute left-4 z-5 grid w-[calc(100%-32px)] grid-cols-3 gap-1.5 rounded-[29px] bg-field-raised p-3 text-field-ink md:hidden",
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
            className={cn(
              "grid h-21 place-content-center justify-items-center gap-2 rounded-[20px] text-[14px] font-medium active:bg-field-sunk",
              isActive(pathname, href) && "bg-field-sunk",
            )}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            onClick={() => setMore(false)}
          >
            <Icon aria-hidden className="size-[22px]" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

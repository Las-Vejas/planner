"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, ViewTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronUp, PanelLeft, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SearchHit } from "@/server/search-actions";
import { PhoneMenu } from "./phone-menu";
import { BAR_ICON, FADES, Sheet, SHEET_ICON, SheetApp, SheetHero, SheetScroller } from "./sheet";
import { SheetSidebar, SheetTabs } from "./sheet-nav";
import { SearchBar, SearchResults, useSearch, type SearchState } from "./sheet-search";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";

type Mode = "rest" | "search" | "focus";
type Controls = {
  /** Lowers the sheet, so only a strip of it is left. */
  focus?: boolean;
  /** What the round + button on phones does. */
  onAdd?: () => void;
  /** Handles a search result on this page. Return false to open its day in Plan instead. */
  onPick?: (hit: SearchHit) => boolean;
};
type Shell = {
  mode: Mode;
  search: SearchState;
  setFocus: (focus: boolean) => void;
  controlsRef: React.RefObject<Controls>;
};

const ShellContext = createContext<Shell | null>(null);

function useShell() {
  const shell = useContext(ShellContext);
  if (!shell) throw new Error("Render this inside <SheetShell>");
  return shell;
}

/** Pages with something to add. Listed here so the + button is there before the page has loaded. */
const ADD_PAGES = ["/", "/plan"];

/** The colour, top bar, sidebar, search and phone menu. Stays in place while pages change inside it. */
export function SheetShell({ sidebar, children }: { sidebar: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const controlsRef = useRef<Controls>({});
  const [focus, setFocus] = useState(false);
  const [side, setSide] = useState(sidebar);
  const search = useSearch((hit) => {
    if (!controlsRef.current.onPick?.(hit)) router.push(`/plan?date=${hit.date}`);
  });
  const mode: Mode = focus ? "focus" : search.open && search.query ? "search" : "rest";
  const sideOpen = side && !focus;

  const { show: showSearch } = search;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (focus || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;
      if (document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      showSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toggleSidebar() {
    setSide(!side);
    document.cookie = `${SIDEBAR_COOKIE}=${side ? 0 : 1}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <SheetApp data-mode={mode} data-sidebar={sideOpen} data-search={search.open} onClick={search.onClickAway}>
      <header className="absolute inset-x-0 top-[env(safe-area-inset-top)] z-3 flex h-14 items-center pr-3.5 pl-[22px] md:pl-3.5">
        <button
          type="button"
          className={cn(
            SHEET_ICON,
            BAR_ICON,
            "max-md:hidden group-data-[mode=focus]/sheet:invisible",
            sideOpen && "text-field-ink md:hover:bg-field-sunk",
          )}
          aria-label="Sidebar"
          aria-pressed={side}
          onClick={toggleSidebar}
        >
          <PanelLeft aria-hidden />
        </button>
        <span
          className={cn(
            "text-[16px] font-semibold tracking-[-0.01em] transition-[color] duration-200 ease-[ease] md:mr-4 md:ml-0.5",
            sideOpen && "md:text-field-ink",
          )}
        >
          Planner
        </span>
        <SheetTabs hidden={sideOpen || focus} />
        <Link
          href="/settings"
          className={cn(
            SHEET_ICON,
            BAR_ICON,
            FADES,
            "mr-[42px] ml-auto max-md:hidden aria-[current=page]:bg-field-on-accent/13",
          )}
          aria-label="Settings"
          aria-current={pathname === "/settings" ? "page" : undefined}
          inert={search.open || sideOpen || focus}
        >
          <Settings aria-hidden />
        </Link>
        <div className="sheet-layer" inert={focus}>
          <SearchBar search={search} />
        </div>
      </header>
      <SheetSidebar open={sideOpen} />
      <ShellContext value={{ mode, search, setFocus, controlsRef }}>{children}</ShellContext>
      <PhoneMenu
        hidden={mode !== "rest"}
        onAdd={ADD_PAGES.includes(pathname) ? () => controlsRef.current.onAdd?.() : undefined}
      />
    </SheetApp>
  );
}

/** Connects a page to the shell while the page is showing. */
export function useSheetControls({ focus = false, onAdd, onPick }: Controls) {
  const { setFocus, controlsRef } = useShell();
  useEffect(() => {
    controlsRef.current = { onAdd, onPick };
    return () => {
      controlsRef.current = {};
    };
  });
  useLayoutEffect(() => {
    setFocus(focus);
    return () => setFocus(false);
  }, [focus, setFocus]);
}

/** Fades the page's words in when it follows another page. The old ones fade out in sheet.css. */
function useArrival() {
  const hero = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!CSS.supports("selector(:active-view-transition-type(day))")) return;
    if (!document.documentElement.matches(":active-view-transition:not(:active-view-transition-type(day))")) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of [hero.current, content.current]) {
      el?.animate([{ opacity: 0, translate: "0 6px" }, {}], {
        delay: 100,
        duration: 240,
        easing: "ease-out",
        fill: "backwards",
      });
    }
  }, []);
  return [hero, content] as const;
}

/** One page: `hero` on the colour, `children` on the sheet, and an optional narrow column beside it (below it on phones). */
export function SheetPage({
  hero,
  aside,
  focus,
  peek,
  scrollerRef,
  children,
}: {
  hero?: React.ReactNode;
  aside?: React.ReactNode;
  /** Shown on the colour while the sheet is down. */
  focus?: React.ReactNode;
  /** The strip of sheet left in focus. Clicking it brings the sheet back. */
  peek?: { label: string; time?: string; onClick: () => void };
  scrollerRef?: React.Ref<HTMLDivElement>;
  children?: React.ReactNode;
}) {
  const { mode, search } = useShell();
  const [heroRef, contentRef] = useArrival();
  return (
    <>
      {/* Above the scroll area, which still covers this space. */}
      {focus && (
        <section
          className="sheet-layer absolute inset-x-0 top-(--sheet-bar) bottom-(--sheet-peek) z-1 flex flex-col items-center justify-center px-6 text-center inert:scale-96"
          inert={mode !== "focus"}
          aria-label="Timer"
        >
          {focus}
        </section>
      )}

      {/* Going to another page dissolves this into the next one. Picking a day in Plan has its own motion. */}
      <ViewTransition name="sheet-page" share={{ day: "none", default: "sheet-page" }} default="none">
        <SheetScroller ref={scrollerRef}>
          <SheetHero>
            <div
              ref={heroRef}
              className="sheet-layer flex h-[212px] flex-col justify-end px-[22px] pb-6 md:h-[164px] md:flex-row md:items-end md:justify-between md:gap-6 md:px-6 md:pb-[22px]"
              inert={mode !== "rest"}
            >
              {hero}
            </div>
          </SheetHero>

          <Sheet>
            {peek && (
              <button
                type="button"
                className="sheet-layer absolute inset-x-0 top-0 z-2 flex h-16 w-full items-center gap-3 px-[22px] text-[15px]"
                inert={mode !== "focus"}
                onClick={peek.onClick}
              >
                <ChevronUp aria-hidden />
                <span>{peek.label}</span>
                {peek.time && <time className="ml-auto text-field-muted">{peek.time}</time>}
              </button>
            )}

            <div
              className="sheet-layer absolute inset-x-0 top-0 px-2.5 pt-2.5 pb-10 md:max-w-[1180px]"
              inert={mode !== "search"}
            >
              <SearchResults search={search} />
            </div>

            <div
              ref={contentRef}
              className={cn(
                "sheet-layer px-[22px] pt-5 pb-[calc(110px+env(safe-area-inset-bottom))] md:max-w-[1180px] md:px-6 md:pb-10",
                aside &&
                  "md:grid md:grid-cols-[minmax(0,1fr)_270px] md:gap-11 md:max-[1081px]:group-data-[sidebar=true]/sheet:block",
              )}
              inert={mode !== "rest"}
              hidden={mode === "search"}
            >
              <div className="min-w-0">{children}</div>
              {aside && <aside>{aside}</aside>}
            </div>
          </Sheet>
        </SheetScroller>
      </ViewTransition>
    </>
  );
}

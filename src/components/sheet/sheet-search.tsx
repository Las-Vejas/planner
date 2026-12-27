"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { ActivityIcon } from "@/components/planner/activity-icon";
import type { SubjectOption } from "@/components/planner/types";
import { activityLabel } from "@/lib/activities";
import { addDays, formatDayMonth, formatWeekdayShort } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { searchBlocks, type SearchHit } from "@/server/search-actions";
import { SHEET_ICON } from "./sheet";

type Found = { query: string; hits: SearchHit[] | null };

/** Search text, results and which result is selected. Results arrive shortly after typing stops. */
export function useSearch(onPick: (hit: SearchHit) => void) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found>({ query: "", hits: [] });
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const query = text.trim();

  useEffect(() => {
    if (!query) return;
    let stale = false;
    const id = setTimeout(async () => {
      const hits = await searchBlocks(query).catch(() => null);
      if (stale) return;
      setFound({ query, hits });
      setSelected(0);
    }, 180);
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [query]);

  function show() {
    setOpen(true);
    // iOS only opens the keyboard when focus happens inside the tap itself.
    inputRef.current?.focus({ preventScroll: true });
  }

  function close(returnFocus = true) {
    setOpen(false);
    setText("");
    setFound({ query: "", hits: [] });
    if (returnFocus) buttonRef.current?.focus({ preventScroll: true });
    else inputRef.current?.blur();
  }

  function pick(hit: SearchHit) {
    close(false);
    onPick(hit);
  }

  /** Clicking anywhere except the bar or a result closes search. Goes on the page's outer element. */
  function onClickAway(e: React.MouseEvent) {
    if (open && !(e.target as Element).closest("[role=search], [role=option]")) close(false);
  }

  const hits = found.hits ?? [];
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length) {
      e.preventDefault();
      setSelected((s) => (s + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === "Enter" && found.query === query && hits[selected]) {
      e.preventDefault();
      pick(hits[selected]);
    }
  }

  return { open, text, setText, query, found, selected, show, close, pick, onKeyDown, onClickAway, inputRef, buttonRef };
}

type SearchState = ReturnType<typeof useSearch>;

/** The bar grows left out of its icon; the icon stays where it is. */
export function SearchBar({ search }: { search: SearchState }) {
  const { inputRef, buttonRef } = search;
  return (
    <div
      className="group/search absolute top-1.5 right-3.5 size-11 overflow-hidden rounded-[13px] bg-field-sheet/0 [transition:width_460ms_var(--field-motion-ease),background-color_160ms_300ms,color_160ms_300ms] data-[open=true]:w-(--sheet-search) data-[open=true]:bg-field-sheet data-[open=true]:text-field-ink data-[open=true]:[transition-delay:0s] md:top-[9px] md:size-[38px] md:rounded-[11px] md:data-[open=true]:w-(--sheet-search)"
      data-open={search.open}
      role="search"
    >
      <input
        ref={inputRef}
        type="search"
        className="pointer-events-none absolute top-0 right-11 h-11 w-[calc(var(--sheet-search)-44px)] pr-1 pl-[15px] text-[16px] opacity-0 outline-none! transition-opacity duration-200 ease-[ease] group-data-[open=true]/search:pointer-events-auto group-data-[open=true]/search:opacity-100 group-data-[open=true]/search:delay-120 group-data-[open=true]/search:duration-250 placeholder:text-field-muted placeholder:opacity-100 md:right-[38px] md:h-[38px] md:w-[calc(var(--sheet-search)-38px)] [&::-webkit-search-cancel-button]:hidden"
        role="combobox"
        aria-expanded={search.query !== ""}
        aria-controls="search-results"
        aria-activedescendant={search.found.hits?.length ? `hit-${search.selected}` : undefined}
        aria-label="Search your plan"
        placeholder="Search your plan"
        autoComplete="off"
        enterKeyHint="search"
        tabIndex={search.open ? undefined : -1}
        aria-hidden={!search.open}
        value={search.text}
        onChange={(e) => search.setText(e.target.value)}
        onKeyDown={search.onKeyDown}
      />
      <button
        ref={buttonRef}
        type="button"
        className={cn(SHEET_ICON, "absolute top-0 right-0 md:size-[38px]")}
        aria-label={search.open ? "Close search" : "Search"}
        aria-expanded={search.open}
        onClick={() => (search.open ? search.close() : search.show())}
      >
        <Search aria-hidden />
      </button>
    </div>
  );
}

function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  return `${formatWeekdayShort(date)} ${formatDayMonth(date)}`;
}

export function SearchResults({ search, today, subjects }: { search: SearchState; today: string; subjects: SubjectOption[] }) {
  const { query, hits } = search.found;
  return (
    <>
      <div id="search-results" role="listbox" aria-label="Results">
        {hits?.map((hit, i) => (
          <button
            key={hit.id}
            id={`hit-${i}`}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={i === search.selected}
            className="flex min-h-[62px] w-full items-center gap-3.5 rounded-field-control px-3 py-[9px] text-left aria-selected:bg-field-sunk [&>svg]:text-field-muted"
            onClick={() => search.pick(hit)}
          >
            <ActivityIcon kind={hit.kind} />
            <span className="min-w-0 flex-1">
              <b className="block truncate font-[550]">{activityLabel(hit.kind, hit.subjectId, subjects)}</b>
              {hit.note && <small className="block truncate text-sm text-field-muted">{hit.note}</small>}
            </span>
            <time className="text-sm text-field-muted">
              {dayLabel(hit.date, today)}, {hit.startTime}
            </time>
          </button>
        ))}
      </div>
      {hits === null && <p className="px-3 py-4 text-field-muted" role="alert">Search didn’t work. Check your connection and try again.</p>}
      {hits?.length === 0 && query && (
        <p className="px-3 py-4 text-field-muted" role="status">
          Nothing in your plan matches “{query}”.
        </p>
      )}
    </>
  );
}

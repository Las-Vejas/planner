"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Field's app colours, each with its own dark text. A book keeps its colour everywhere. */
const COLOURS = [
  "bg-field-app-planner text-(--field-on-planner)",
  "bg-field-app-orange text-(--field-on-orange)",
  "bg-field-app-recall text-(--field-on-recall)",
  "bg-field-app-emerald text-(--field-on-emerald)",
  "bg-field-app-study text-(--field-on-study)",
  "bg-field-app-center text-(--field-on-center)",
];

export const bookColour = (id: number) => COLOURS[id % COLOURS.length];

type Covered = { id: number; title: string; author: string | null; coverId: number | null };

/** The real cover, on top of a drawn one that shows when there is no picture. */
export function BookCover({ book, small, className }: { book: Covered; small?: boolean; className?: string }) {
  // The picture that failed, so a new cover gets its own try.
  const [failed, setFailed] = useState<number | null>(null);
  return (
    <span
      className={cn(
        "relative flex aspect-2/3 flex-col justify-between overflow-hidden text-left",
        small ? "w-10 flex-none rounded-l-[2px] rounded-r-[5px]" : "rounded-l-[4px] rounded-r-[8px] py-2.5 pr-2 pl-4",
        bookColour(book.id),
        className,
      )}
    >
      <span aria-hidden className={cn("absolute inset-y-0 left-0 border-r border-current/20 bg-current/10", small ? "w-1" : "w-2")} />
      {!small && (
        <>
          <b className="line-clamp-5 text-[14px] leading-[1.2] font-semibold tracking-[-0.01em] wrap-anywhere md:text-[17px]">
            {book.title}
          </b>
          <span className="line-clamp-2 text-[13px] leading-[1.2]">{book.author}</span>
        </>
      )}
      {book.coverId !== null && book.coverId !== failed && (
        // Already the right size, and next/image would only add a step.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/covers/${book.coverId}${small ? "?small" : ""}`}
          alt=""
          onError={() => setFailed(book.coverId)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {/* Keeps a pale cover apart from the page. */}
      <span aria-hidden className="absolute inset-0 rounded-[inherit] ring-1 ring-black/12 ring-inset dark:ring-white/12" />
    </span>
  );
}

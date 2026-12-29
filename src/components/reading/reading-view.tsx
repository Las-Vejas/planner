"use client";

import { useState } from "react";
import { HeroText, sheetButton, SheetPage, useSheetControls } from "@las-vejas/field/sheet";
import { BUTTON } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { formatDayMonth, formatDayMonthYear } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Book } from "@/server/reading-queries";
import { AddBookDialog } from "./add-book-dialog";
import { BookCover, bookColour } from "./book-cover";
import { BookDialog } from "./book-dialog";

const HEADING = "flex min-h-11 items-center text-[17px] font-[550] tracking-[-0.015em]";

/** Books on the go stand face out on a shelf. Finished ones stand spine out below. */
export function ReadingView({ reading, finished, today }: { reading: Book[]; finished: Book[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  useSheetControls({ onAdd: () => setAdding(true) });
  const open = [...reading, ...finished].find((b) => b.id === openId) ?? null;

  return (
    <>
      <SheetPage
        hero={
          <HeroText
            title="Reading"
            detail={
              reading.length + finished.length === 0
                ? "No books yet"
                : [reading.length && `${reading.length} on the go`, finished.length && `${finished.length} finished`]
                    .filter(Boolean)
                    .join(", ")
            }
          >
            {/* Phones have the round button for this. */}
            <button type="button" className={cn(sheetButton({ main: true }), "max-md:hidden")} onClick={() => setAdding(true)}>
              Add book
            </button>
          </HeroText>
        }
      >
        <h2 className={HEADING}>Reading now</h2>
        {reading.length === 0 ? (
          <p className="text-[15px] text-field-muted">Add the book you’re reading and it stands here.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-y-6 overflow-x-clip pt-2 md:grid-cols-[repeat(auto-fill,168px)]">
            {reading.map((book) => (
              <FacingBook key={book.id} book={book} onOpen={() => setOpenId(book.id)} />
            ))}
          </ul>
        )}

        <h2 className={cn(HEADING, "mt-6")}>Finished</h2>
        {finished.length === 0 ? (
          <p className="text-[15px] text-field-muted">Books you finish show up here.</p>
        ) : (
          <FinishedShelf books={finished} today={today} onEdit={setOpenId} />
        )}
      </SheetPage>
      <AddBookDialog open={adding} onOpenChange={setAdding} today={today} />
      <BookDialog book={open} onClose={() => setOpenId(null)} today={today} />
    </>
  );
}

function FacingBook({ book, onOpen }: { book: Book; onOpen: () => void }) {
  const percent = Math.round((book.page / book.totalPages) * 100);
  return (
    <li className="group min-w-0">
      <button
        type="button"
        aria-label={`${book.title}, page ${book.page} of ${book.totalPages}`}
        onClick={onOpen}
        className="block w-full text-left"
      >
        <span className="block pr-3 md:pr-6">
          {/* Picked up a little under the mouse. */}
          <BookCover
            book={book}
            className="origin-bottom transition-transform duration-300 ease-field group-hover:-translate-y-2 group-hover:-rotate-2 group-has-focus-visible:-translate-y-2 group-has-focus-visible:-rotate-2 motion-reduce:transition-none"
          />
        </span>
        {/* The last book's piece of shelf runs on to the edge. */}
        <span aria-hidden className="block h-2 bg-field-line group-last:w-[2000px]" />
        <span className="block pt-3 pr-3 md:pr-6">
          <span className="block h-1.5 overflow-hidden rounded-field-pill bg-field-sunk">
            <span
              className="block h-full rounded-field-pill bg-field-accent transition-[width] duration-field-move ease-field motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </span>
          <span className="mt-2 block text-[15px] leading-[1.3] font-[550]">Page {book.page}</span>
          <span className="block text-[14px] leading-[1.4] text-field-muted">{book.totalPages - book.page} to go</span>
        </span>
      </button>
    </li>
  );
}

/** Longer books are thicker, and heights differ a little, as on a real shelf. 14px of each stands behind the shelf until it is picked. */
const spineSize = (book: Book) => ({
  width: Math.round(Math.min(64, 44 + book.totalPages / 40)),
  height: 166 + ((book.id * 7) % 5) * 6,
});

function FinishedShelf({ books, today, onEdit }: { books: Book[]; today: string; onEdit: (id: number) => void }) {
  const [pickedId, setPickedId] = useState<number | null>(null);
  const picked = books.find((b) => b.id === pickedId) ?? books[0];
  const finishedOn = picked.finishedOn;
  return (
    <>
      {/* Each row is 200px, and the background draws one shelf at the bottom of each. */}
      <ul className="flex flex-wrap [background:repeating-linear-gradient(transparent_0_192px,var(--field-line)_192px_200px)]">
        {books.map((book) => (
          <li key={book.id} className="mb-2 flex h-[192px] items-end overflow-hidden pr-[3px]">
            <button
              type="button"
              aria-pressed={book.id === picked.id}
              aria-label={book.author ? `${book.title}, ${book.author}` : book.title}
              onClick={() => setPickedId(book.id)}
              style={spineSize(book)}
              className={cn(
                "flex translate-y-[14px] items-center justify-center rounded-t-[4px] px-1 pt-2 pb-[22px] transition-transform duration-field-move ease-field -outline-offset-4 not-aria-pressed:hover:translate-y-[5px] aria-pressed:translate-y-0 motion-reduce:transition-none",
                bookColour(book.id),
              )}
            >
              <span className="line-clamp-2 max-h-full text-[14px] leading-[1.15] font-semibold tracking-[-0.01em] text-balance [writing-mode:vertical-rl]">
                {book.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex max-w-[620px] items-center gap-3.5 pt-4">
        <BookCover key={picked.id} book={picked} small />
        <div aria-live="polite" className="min-w-0 flex-1">
          <b className="line-clamp-2 text-[16px] leading-[1.3] font-[550]">{picked.title}</b>
          {picked.author && <span className="block truncate text-[14px] leading-[1.4] text-field-muted">{picked.author}</span>}
          <span className="block text-[14px] leading-[1.4] text-field-muted">
            {picked.totalPages} pages
            {finishedOn &&
              `, finished ${finishedOn.slice(0, 4) === today.slice(0, 4) ? formatDayMonth(finishedOn) : formatDayMonthYear(finishedOn)}`}
          </span>
        </div>
        <Button variant="secondary" className={BUTTON} onClick={() => onEdit(picked.id)}>
          Edit
        </Button>
      </div>
    </>
  );
}

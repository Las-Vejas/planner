"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BUTTON, CONTROL, Field, useAction } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { BookInput, FoundBook } from "@/lib/books";
import { cn } from "@/lib/utils";
import { addBook, findBooks } from "@/server/reading-actions";
import { BookCover } from "./book-cover";
import { BookFields, FinishedOnInput, NumberInput } from "./book-fields";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; today: string };

export function AddBookDialog({ open, onOpenChange, today }: Props) {
  const [book, setBook] = useState<BookInput | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setBook(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle>Add book</DialogTitle>
          <DialogDescription className="text-[14px]">
            {book ? "Check the details, then add it to your shelf." : "Look it up by title or author, on Open Library."}
          </DialogDescription>
        </DialogHeader>
        {book ? (
          <NewBook
            start={book}
            today={today}
            onBack={() => setBook(null)}
            onAdded={() => {
              setBook(null);
              onOpenChange(false);
            }}
          />
        ) : (
          <FindBook onPick={setBook} />
        )}
      </DialogContent>
    </Dialog>
  );
}

const PAUSE = 400;

function FindBook({ onPick }: { onPick: (book: BookInput) => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string; found?: FoundBook[] }>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Waits for a pause in typing. Only the last search counts. */
  function search(next: string) {
    setText(next);
    clearTimeout(timer.current);
    const turn = ++latest.current;
    if (next.trim().length < 3) return setState({});
    setState((s) => ({ found: s.found, busy: true }));
    timer.current = setTimeout(async () => {
      const result = await findBooks(next).catch(() => ({ ok: false as const, error: "Couldn't search. Try again" }));
      if (turn !== latest.current) return;
      setState(result.ok ? { found: result.data } : { error: result.error });
    }, PAUSE);
  }

  const { busy, error, found } = state;
  return (
    <>
      <Input
        type="search"
        aria-label="Title or author"
        placeholder="Title or author"
        autoComplete="off"
        className={CONTROL}
        value={text}
        onChange={(e) => search(e.target.value)}
      />
      {/* One height, so the dialog doesn't jump while you type. */}
      <div className={cn("h-[min(340px,42dvh)] overflow-y-auto transition-opacity", busy && found && "opacity-50")}>
        {found?.length ? (
          <ul>
            {found.map((f, i) => (
              <li key={f.key} className="border-b border-field-line last:border-b-0">
                <button
                  type="button"
                  className="flex min-h-16 w-full items-center gap-3.5 py-2 text-left"
                  onClick={() =>
                    onPick({ title: f.title, author: f.author, totalPages: f.totalPages ?? NaN, coverId: f.coverId, finishedOn: null })
                  }
                >
                  <BookCover book={{ ...f, id: i }} small />
                  <span className="min-w-0 flex-1">
                    <b className="line-clamp-2 text-[16px] leading-[1.3] font-[550]">{f.title}</b>
                    <small className="block truncate text-[14px] leading-[1.4] text-field-muted">
                      {[f.author, f.totalPages && `${f.totalPages} pages`].filter(Boolean).join(", ")}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="py-2 text-[15px] text-field-muted">
            {error ?? (busy ? "Searching…" : found ? "No book found. Check the spelling, or fill it in yourself." : "")}
          </p>
        )}
      </div>
      <Button
        variant="secondary"
        className={BUTTON}
        onClick={() => onPick({ title: text.trim(), author: "", totalPages: NaN, coverId: null, finishedOn: null })}
      >
        Fill it in yourself
      </Button>
    </>
  );
}

function NewBook({
  start,
  today,
  onBack,
  onAdded,
}: {
  start: BookInput;
  today: string;
  onBack: () => void;
  onAdded: () => void;
}) {
  const [book, setBook] = useState(start);
  const [page, setPage] = useState(0);
  const [saving, run] = useAction();
  const change = (part: Partial<BookInput>) => setBook((b) => ({ ...b, ...part }));
  const finished = book.finishedOn !== null;

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => addBook(book, page),
          () => {
            toast.success(`${book.title.trim()} added`);
            onAdded();
          },
        );
      }}
    >
      <div className="grid grid-cols-2 gap-1 rounded-field-control bg-field-sunk p-1" role="group" aria-label="Shelf">
        {[false, true].map((isFinished) => (
          <button
            key={String(isFinished)}
            type="button"
            aria-pressed={finished === isFinished}
            onClick={() => change({ finishedOn: isFinished ? today : null })}
            className="min-h-11 rounded-[10px] text-[15px] text-field-muted transition-colors duration-field-press aria-pressed:bg-field-sheet aria-pressed:font-[550] aria-pressed:text-field-ink"
          >
            {isFinished ? "Finished" : "Reading now"}
          </button>
        ))}
      </div>
      <BookFields value={book} onChange={change}>
        {book.finishedOn !== null ? (
          <FinishedOnInput value={book.finishedOn} today={today} onChange={(finishedOn) => change({ finishedOn })} />
        ) : (
          <Field label="You’re on page">
            <NumberInput min={0} max={book.totalPages || undefined} value={page} onChange={setPage} />
          </Field>
        )}
      </BookFields>
      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button type="button" variant="secondary" className={BUTTON} onClick={onBack}>
          Back
        </Button>
        <Button type="submit" className={BUTTON} disabled={saving}>
          Add book
        </Button>
      </div>
    </form>
  );
}

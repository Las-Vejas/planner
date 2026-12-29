"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BUTTON, Field, useAction } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { BookInput } from "@/lib/books";
import { deleteBook, finishBook, reopenBook, setPage, updateBook } from "@/server/reading-actions";
import type { Book } from "@/server/reading-queries";
import { BookCover } from "./book-cover";
import { BookFields, FinishedOnInput, NumberInput } from "./book-fields";

type Props = { book: Book | null; onClose: () => void; today: string };

/** One book: the page you're on, its details, and deleting it. */
export function BookDialog({ book, onClose, today }: Props) {
  // Stays while the dialog closes, after `book` is gone.
  const [shown, setShown] = useState(book);
  if (book && book !== shown) setShown(book);
  return (
    <Dialog open={book !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {shown && <BookForms key={shown.id} book={shown} onClose={onClose} today={today} />}
      </DialogContent>
    </Dialog>
  );
}

function BookForms({ book, onClose, today }: { book: Book; onClose: () => void; today: string }) {
  const [view, setView] = useState<"page" | "details" | "delete">(book.status === "finished" ? "details" : "page");
  if (view === "delete") return <DeleteBook book={book} onKeep={() => setView("details")} onClose={onClose} />;
  if (view === "details") {
    return (
      <EditBook
        book={book}
        today={today}
        onDelete={() => setView("delete")}
        onReopened={() => setView("page")}
        onClose={onClose}
      />
    );
  }
  return <PageForm book={book} onDetails={() => setView("details")} onClose={onClose} />;
}

function PageForm({ book, onDetails, onClose }: { book: Book; onDetails: () => void; onClose: () => void }) {
  const [page, setPageText] = useState(book.page);
  const [saving, run] = useAction();
  const [, runUndo] = useAction();

  /** The last page finishes the book. */
  function save(to: number) {
    if (to !== book.totalPages) return run(() => setPage(book.id, to), onClose);
    run(
      () => finishBook(book.id),
      () => {
        toast.success(`${book.title} finished`, {
          action: { label: "Undo", onClick: () => runUndo(() => reopenBook(book.id, book.page)) },
        });
        onClose();
      },
    );
  }

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save(page);
      }}
    >
      <DialogHeader className="flex-row items-center gap-3.5 pr-8 text-left">
        <BookCover book={book} small className="w-14" />
        <div className="min-w-0">
          <DialogTitle className="text-[18px] leading-[1.25]">{book.title}</DialogTitle>
          <DialogDescription className="mt-1 text-[14px]">
            {[book.author, `${book.totalPages} pages`].filter(Boolean).join(", ")}
          </DialogDescription>
        </div>
      </DialogHeader>
      <Field label="You’re on page">
        <NumberInput min={0} max={book.totalPages} value={page} onChange={setPageText} onFocus={(e) => e.target.select()} />
      </Field>
      <div className="grid gap-2">
        <Button type="submit" className={BUTTON} disabled={saving}>
          Save page
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" className={BUTTON} disabled={saving} onClick={() => save(book.totalPages)}>
            Mark finished
          </Button>
          <Button type="button" variant="secondary" className={BUTTON} onClick={onDetails}>
            Edit details
          </Button>
        </div>
      </div>
    </form>
  );
}

function EditBook({
  book,
  today,
  onDelete,
  onReopened,
  onClose,
}: {
  book: Book;
  today: string;
  onDelete: () => void;
  onReopened: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<BookInput>({
    title: book.title,
    author: book.author ?? "",
    totalPages: book.totalPages,
    coverId: book.coverId,
    finishedOn: book.finishedOn,
  });
  const [saving, run] = useAction();
  const change = (part: Partial<BookInput>) => setForm((f) => ({ ...f, ...part }));
  const finished = book.status === "finished";
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateBook(book.id, form), onClose);
      }}
    >
      <DialogHeader className="text-left">
        <DialogTitle>Edit book</DialogTitle>
        <DialogDescription className="sr-only">Title, author and pages.</DialogDescription>
      </DialogHeader>
      <BookFields value={form} onChange={change}>
        {finished && (
          <FinishedOnInput value={form.finishedOn ?? ""} today={today} onChange={(finishedOn) => change({ finishedOn })} />
        )}
      </BookFields>
      <div className="grid gap-2 pt-1">
        <Button type="submit" className={BUTTON} disabled={saving}>
          Save book
        </Button>
        <div className={finished ? "grid grid-cols-2 gap-2" : "grid"}>
          {finished && (
            <Button
              type="button"
              variant="secondary"
              className={BUTTON}
              disabled={saving}
              onClick={() => run(() => reopenBook(book.id, book.page), onReopened)}
            >
              Not finished yet
            </Button>
          )}
          <Button type="button" variant="outline" className={`${BUTTON} text-field-danger`} onClick={onDelete}>
            Delete book
          </Button>
        </div>
      </div>
    </form>
  );
}

function DeleteBook({ book, onKeep, onClose }: { book: Book; onKeep: () => void; onClose: () => void }) {
  const [deleting, run] = useAction();
  return (
    <>
      <DialogHeader className="pr-8 text-left">
        <DialogTitle className="leading-[1.25]">Delete {book.title}?</DialogTitle>
        <DialogDescription className="text-[15px]">
          It leaves your shelf, along with the pages you logged. You can’t undo this.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className={BUTTON} onClick={onKeep}>
          Keep book
        </Button>
        <Button
          variant="outline"
          className={`${BUTTON} text-field-danger`}
          disabled={deleting}
          onClick={() =>
            run(
              () => deleteBook(book.id),
              () => {
                toast.success(`${book.title} deleted`);
                onClose();
              },
            )
          }
        >
          Delete book
        </Button>
      </div>
    </>
  );
}

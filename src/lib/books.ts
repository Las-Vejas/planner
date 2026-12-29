/** What you fill in about a book. */
export type BookInput = {
  title: string;
  author: string;
  totalPages: number;
  coverId: number | null;
  /** "YYYY-MM-DD" for a finished book, otherwise null. */
  finishedOn: string | null;
};

/** A book found on Open Library. Its page count is often missing. */
export type FoundBook = { key: string; title: string; author: string; totalPages: number | null; coverId: number | null };

type Log = { id: number; pages: number };

/**
 * How to get a book to `page`, given what was logged so far (newest first).
 * Going on adds pages to today. Going back takes them off the latest days first.
 */
export function planPageMove(startPage: number, logs: Log[], page: number) {
  let extra = page - startPage - logs.reduce((sum, l) => sum + l.pages, 0);
  if (extra >= 0) return { startPage, add: extra, change: [] as Log[] };
  const change: Log[] = [];
  for (const log of logs) {
    if (extra === 0) break;
    const taken = Math.min(log.pages, -extra);
    change.push({ id: log.id, pages: log.pages - taken });
    extra += taken;
  }
  return { startPage: startPage + extra, add: 0, change };
}

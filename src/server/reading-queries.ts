import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { books, readingLogs } from "@/db/schema";

/** Books on the go in the order they were added, and finished ones, newest first. */
export async function getReadingData() {
  const rows = await db
    .select({
      id: books.id,
      title: books.title,
      author: books.author,
      totalPages: books.totalPages,
      coverId: books.coverId,
      status: books.status,
      finishedOn: books.finishedOn,
      page: sql<number>`${books.startPage} + coalesce(sum(${readingLogs.pages}), 0)`.mapWith(Number),
    })
    .from(books)
    .leftJoin(readingLogs, eq(readingLogs.bookId, books.id))
    .groupBy(books.id)
    .orderBy(desc(books.finishedOn), asc(books.id));
  return {
    reading: rows.filter((b) => b.status === "reading"),
    finished: rows.filter((b) => b.status === "finished"),
  };
}

export type Book = Awaited<ReturnType<typeof getReadingData>>["reading"][number];

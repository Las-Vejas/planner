"use server";

import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { books, readingLogs } from "@/db/schema";
import { planPageMove, type BookInput, type FoundBook } from "@/lib/books";
import { isDateString, todayLocal } from "@/lib/dates";
import type { ActionResult } from "./planner-actions";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const fail = (error: string): ActionResult<never> => ({ ok: false, error });

function done(): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/* ---------- Open Library ---------- */

const RESULTS = 8;

const searchResult = z.object({
  docs: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      author_name: z.array(z.string()).optional(),
      cover_i: z.number().int().positive().optional().catch(undefined),
      number_of_pages_median: z.number().int().positive().optional().catch(undefined),
    }),
  ),
});

/** Looks books up on Open Library, a free library catalogue. */
export async function findBooks(text: string): Promise<ActionResult<FoundBook[]>> {
  const query = String(text).trim().slice(0, 120);
  if (query.length < 3) return { ok: true, data: [] };
  const params = new URLSearchParams({
    q: query,
    limit: String(RESULTS),
    fields: "key,title,author_name,cover_i,number_of_pages_median",
  });
  try {
    const response = await fetch(`https://openlibrary.org/search.json?${params}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Open Library answered ${response.status}`);
    const { docs } = searchResult.parse(await response.json());
    return {
      ok: true,
      data: docs.map((d) => ({
        key: d.key,
        title: d.title,
        author: d.author_name?.[0] ?? "",
        totalPages: d.number_of_pages_median ?? null,
        coverId: d.cover_i ?? null,
      })),
    };
  } catch (error) {
    console.error("Looking up a book failed:", error);
    return fail("Couldn't reach Open Library. Try again, or fill the book in yourself");
  }
}

/* ---------- Books ---------- */

const pageNumber = z.number("Fill in the page").int("The page must be a whole number").min(0, "The page can't be negative");

const bookSchema = z.object({
  title: z.string().trim().min(1, "Fill in the title").max(200, "That title is too long"),
  author: z
    .string()
    .trim()
    .max(200, "That author is too long")
    .transform((v) => v || null),
  totalPages: z
    .number("Fill in how many pages it has")
    .int("Pages must be a whole number")
    .min(1, "Fill in how many pages it has")
    .max(20_000, "That's too many pages"),
  coverId: z.number().int().positive().max(2_147_483_647).nullable(),
  finishedOn: z
    .string()
    .refine((d) => isDateString(d) && d <= todayLocal(), "Pick today or an earlier day")
    .nullable(),
});

/** Adds a book you're reading, on the page you're on, or one you've finished. */
export async function addBook(raw: BookInput, page: number): Promise<ActionResult> {
  const parsed = bookSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const book = parsed.data;
  const at = pageNumber.safeParse(book.finishedOn ? book.totalPages : page);
  if (!at.success) return fail(at.error.issues[0].message);
  if (at.data > book.totalPages) return fail(`The book only has ${book.totalPages} pages`);
  await db.insert(books).values({ ...book, startPage: at.data, status: book.finishedOn ? "finished" : "reading" });
  return done();
}

/** Changes a book's details. A finished book stays finished. */
export async function updateBook(id: number, raw: BookInput): Promise<ActionResult> {
  const parsed = bookSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { finishedOn, ...details } = parsed.data;
  const error = await db.transaction(async (tx) => {
    const book = await lockBook(tx, id);
    if (!book) return "Book not found";
    if (book.status === "finished") {
      if (!finishedOn) return "Pick the day you finished it";
      await tx.update(books).set({ ...details, finishedOn }).where(eq(books.id, id));
      await movePage(tx, book, details.totalPages);
      return null;
    }
    if (book.page > details.totalPages) return `You're already on page ${book.page}`;
    await tx.update(books).set(details).where(eq(books.id, id));
    return null;
  });
  return error ? fail(error) : done();
}

/** Sets the page you're on. */
export async function setPage(id: number, page: number): Promise<ActionResult> {
  const parsed = pageNumber.safeParse(page);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const error = await db.transaction(async (tx) => {
    const book = await lockBook(tx, id);
    if (!book) return "Book not found";
    if (parsed.data > book.totalPages) return `The book only has ${book.totalPages} pages`;
    await movePage(tx, book, parsed.data);
    return null;
  });
  return error ? fail(error) : done();
}

/** Puts a book on the finished shelf, dated today. */
export async function finishBook(id: number): Promise<ActionResult> {
  const found = await db.transaction(async (tx) => {
    const book = await lockBook(tx, id);
    if (!book) return false;
    if (book.status === "finished") return true;
    await movePage(tx, book, book.totalPages);
    await tx.update(books).set({ status: "finished", finishedOn: todayLocal() }).where(eq(books.id, id));
    return true;
  });
  return found ? done() : fail("Book not found");
}

/** Puts a finished book back with the ones you're reading, on the given page. */
export async function reopenBook(id: number, page: number): Promise<ActionResult> {
  const found = await db.transaction(async (tx) => {
    const book = await lockBook(tx, id);
    if (!book) return false;
    await movePage(tx, book, Math.min(Math.max(0, Math.trunc(page) || 0), book.totalPages));
    await tx.update(books).set({ status: "reading", finishedOn: null }).where(eq(books.id, id));
    return true;
  });
  return found ? done() : fail("Book not found");
}

/** Deletes a book and what was logged for it. */
export async function deleteBook(id: number): Promise<ActionResult> {
  await db.delete(books).where(eq(books.id, id));
  return done();
}

/** Reads a book and its log, and keeps others from changing it until the transaction ends. */
async function lockBook(tx: Tx, id: number) {
  const [book] = await tx.select().from(books).where(eq(books.id, id)).for("update");
  if (!book) return null;
  const logs = await tx
    .select({ id: readingLogs.id, date: readingLogs.date, pages: readingLogs.pages })
    .from(readingLogs)
    .where(eq(readingLogs.bookId, id))
    .orderBy(desc(readingLogs.date), desc(readingLogs.id));
  return { ...book, logs, page: logs.reduce((sum, l) => sum + l.pages, book.startPage) };
}

async function movePage(tx: Tx, book: NonNullable<Awaited<ReturnType<typeof lockBook>>>, page: number) {
  const { startPage, add, change } = planPageMove(book.startPage, book.logs, page);
  if (startPage !== book.startPage) await tx.update(books).set({ startPage }).where(eq(books.id, book.id));
  for (const { id, pages } of change) {
    if (pages === 0) await tx.delete(readingLogs).where(eq(readingLogs.id, id));
    else await tx.update(readingLogs).set({ pages }).where(eq(readingLogs.id, id));
  }
  if (add === 0) return;
  const today = todayLocal();
  const log = book.logs.find((l) => l.date === today);
  if (log) await tx.update(readingLogs).set({ pages: log.pages + add }).where(eq(readingLogs.id, log.id));
  else await tx.insert(readingLogs).values({ bookId: book.id, date: today, pages: add });
}

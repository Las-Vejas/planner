import { todayLocal } from "../../src/lib/dates";
import { expect, test } from "./fixtures";

// Filled in by hand, so this doesn't depend on Open Library.
test("a book can be added, read, finished, reopened and deleted", async ({ page, sql }) => {
  const saved = async () => (await sql`select status, start_page, finished_on::text as finished_on from books`)[0];
  const logged = async () => (await sql`select date::text as date, pages from reading_logs`).map((l) => ({ ...l }));
  const dialog = page.getByRole("dialog");

  await page.goto("/reading");
  await expect(page.getByText("No books yet")).toBeVisible();
  await page.getByRole("button", { name: "Add book" }).first().click();
  await dialog.getByRole("button", { name: "Fill it in yourself" }).click();
  await dialog.getByLabel("Title").fill("The Long Walk Home");
  await dialog.getByLabel("Author").fill("Sam Sample");
  await dialog.getByLabel("Pages in the book").fill("200");
  await dialog.getByLabel("You’re on page").fill("20");
  await dialog.getByRole("button", { name: "Add book" }).click();

  await page.getByRole("button", { name: "The Long Walk Home, page 20 of 200" }).click();
  await dialog.getByLabel("You’re on page").fill("50");
  await dialog.getByRole("button", { name: "Save page" }).click();
  const onPage50 = page.getByRole("button", { name: "The Long Walk Home, page 50 of 200" });
  await expect(onPage50).toBeVisible();
  expect(await saved()).toEqual({ status: "reading", start_page: 20, finished_on: null });
  expect(await logged()).toEqual([{ date: todayLocal(), pages: 30 }]);

  await onPage50.click();
  await dialog.getByRole("button", { name: "Mark finished" }).click();
  await expect(page.getByText("1 finished")).toBeVisible();
  expect(await saved()).toEqual({ status: "finished", start_page: 20, finished_on: todayLocal() });

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog.getByRole("button", { name: "Not finished yet" }).click();
  await expect(page.getByText("1 on the go")).toBeVisible();
  expect(await saved()).toMatchObject({ status: "reading", finished_on: null });

  await page.goto("/reading");
  await page.getByRole("button", { name: /^The Long Walk Home, page/ }).click();
  await dialog.getByRole("button", { name: "Edit details" }).click();
  await dialog.getByRole("button", { name: "Delete book" }).click();
  await dialog.getByRole("button", { name: "Delete book" }).click();
  await expect(page.getByText("No books yet")).toBeVisible();
  expect(await saved()).toBeUndefined();
  expect(await logged()).toEqual([]);
});

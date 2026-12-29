import { addDays, dateRange, formatLong, todayLocal } from "../../src/lib/dates";
import { ALL_DAY, expect, test } from "./fixtures";

test("a block can be added, changed, undone and deleted", async ({ page, sql }) => {
  await page.goto("/");
  await expect(page.getByText("Nothing planned today")).toBeVisible();
  await page.getByRole("button", { name: "Add a block" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start").fill("10:15");
  await dialog.getByLabel("Minutes", { exact: true }).fill("45");
  await dialog.getByLabel("Note").fill("Chapter 3");
  await dialog.getByRole("button", { name: "Save" }).click();

  const undo = page.getByRole("button", { name: "Undo last change" });
  await expect(undo).toBeEnabled();
  const saved = () => sql`select start_time, duration_min, note, done from blocks`;
  expect(await saved()).toEqual([{ start_time: "10:15", duration_min: 45, note: "Chapter 3", done: false }]);

  await page.goto("/plan");
  await page.getByRole("button", { name: "Edit Physics, 10:15" }).click();
  await dialog.getByLabel("Start").fill("11:00");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Edit Physics, 11:00" })).toBeVisible();
  await undo.click();
  await expect(page.getByRole("button", { name: "Edit Physics, 10:15" })).toBeVisible();

  await page.getByRole("button", { name: "Edit Physics, 10:15" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Nothing planned", { exact: true })).toBeVisible();
  await expect.poll(async () => (await saved()).length).toBe(0);
});

test("the timer starts, pauses and finishes the block that's on now", async ({ page, sql, addBlocks }) => {
  await addBlocks(ALL_DAY);
  await page.goto("/");
  await expect(page.getByText(/^Now, until/)).toBeVisible();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Carry on" })).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect.poll(async () => (await sql`select id from blocks where done`).length).toBe(1);
});

test("generating a plan fills the empty days and keeps the planned ones", async ({ page, sql, addBlocks }) => {
  const today = todayLocal();
  const tomorrow = addDays(today, 1);
  await addBlocks([{ date: tomorrow, startTime: "08:00", durationMin: 30, kind: "walk" }]);
  await page.goto("/plan");
  await page.getByRole("button", { name: "Generate" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Generate" }).click();
  await expect(page.getByText("Planned 6 days, kept 1 already planned")).toBeVisible();

  const rows = await sql<{ date: string }[]>`select distinct date::text as date from blocks order by 1`;
  expect(rows.map((r) => r.date)).toEqual(dateRange(today, addDays(today, 6)));
  expect(await sql`select kind from blocks where date = ${tomorrow}`).toEqual([{ kind: "walk" }]);
});

test("the calendar opens another day", async ({ page, addBlocks }) => {
  const day = addDays(todayLocal(), 1);
  await addBlocks([{ date: day, startTime: "08:00", durationMin: 30, kind: "walk" }]);
  await page.goto(`/plan?date=${day}`);
  await expect(page.getByRole("button", { name: "Edit Walk, 08:00" })).toBeVisible();
  await page.getByRole("link", { name: "Today", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: formatLong(todayLocal()) })).toBeVisible();
});

test("habits are ticked by hand and by the plan", async ({ page, sql, addBlocks }) => {
  await page.goto("/settings");
  await page.getByRole("textbox", { name: "New habit" }).fill("Stretch");
  await page.getByRole("button", { name: "Add habit" }).click();
  await expect(page.getByRole("textbox", { name: "New habit" })).toHaveValue("");
  await sql`insert into habits (name, kind, sort_order) values ('Practise', 'piano', 1)`;
  await addBlocks([{ startTime: "00:00", durationMin: 5, kind: "piano", done: true }]);

  await page.goto("/");
  const stretch = page.getByRole("checkbox", { name: "Mark Stretch done" });
  await stretch.click();
  await expect.poll(async () => (await sql`select 1 from habit_logs`).length).toBe(1);
  await page.reload();
  await expect(stretch).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Mark Practise done" })).toBeChecked();
  await expect(page.getByText("Ticked by your plan")).toBeVisible();
});

test("the export has every table", async ({ request, sql }) => {
  const { data } = await (await request.get("/api/export")).json();
  const tables = await sql<{ name: string }[]>`
    select table_name as name from information_schema.tables where table_schema = 'public'`;
  const camel = (name: string) => name.replace(/_(\w)/g, (_, c: string) => c.toUpperCase());
  expect(Object.keys(data).sort()).toEqual(tables.map((t) => camel(t.name)).sort());
});

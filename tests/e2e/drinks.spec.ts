import { todayLocal } from "../../src/lib/dates";
import { expect, test } from "./fixtures";

test("a can is logged from Today in one tap and can be undone", async ({ page, sql }) => {
  const saved = async () => (await sql`select kind, date::text as date from drinks order by id`).map((d) => ({ ...d }));
  await page.goto("/");
  await page.getByRole("button", { name: "Add Monster, 0 today" }).click();
  await expect(page.getByRole("button", { name: "Add Monster, 1 today" })).toBeVisible();
  await expect(page.getByText("Monster added")).toBeVisible();
  expect(await saved()).toEqual([{ kind: "monster", date: todayLocal() }]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add Monster, 0 today" })).toBeVisible();
  await expect.poll(saved).toEqual([]);
});

test("a can can be corrected, deleted and put back on the Drinks page", async ({ page, sql }) => {
  const saved = async () => (await sql`select kind, date::text as date, time from drinks`).map((d) => ({ ...d }));
  const today = todayLocal();
  const dialog = page.getByRole("dialog");
  await sql`insert into drinks (kind, date, time) values ('monster', ${today}, '08:15')`;

  await page.goto("/drinks");
  await expect(page.getByText(`1 can in ${today.slice(0, 4)}`)).toBeVisible();
  await page.getByRole("button", { name: "Edit Monster, Today, 08:15" }).click();
  await dialog.getByRole("radio", { name: "Red Bull" }).click();
  await dialog.getByLabel("Time").fill("09:30");
  await dialog.getByRole("button", { name: "Save can" }).click();
  const row = page.getByRole("button", { name: "Edit Red Bull, Today, 09:30" });
  await expect(row).toBeVisible();
  const changed = [{ kind: "red_bull", date: today, time: "09:30" }];
  expect(await saved()).toEqual(changed);

  await row.click();
  await dialog.getByRole("button", { name: "Delete can" }).click();
  await expect(page.getByText(/^No cans in/)).toBeVisible();
  expect(await saved()).toEqual([]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(row).toBeVisible();
  expect(await saved()).toEqual(changed);
});

test("each year is counted on its own", async ({ page, sql }) => {
  const year = Number(todayLocal().slice(0, 4));
  await sql`insert into drinks (kind, date, time) values
    ('monster', ${`${year - 1}-03-04`}, '10:00'), ('red_bull', ${`${year - 1}-03-05`}, '10:00'),
    ('monster', ${`${year}-01-01`}, '10:00')`;
  await page.goto("/drinks");
  await expect(page.getByText(`1 can in ${year}`)).toBeVisible();
  await page.getByRole("button", { name: "Year before" }).click();
  await expect(page.getByText(`2 cans in ${year - 1}`)).toBeVisible();
  await page.getByRole("button", { name: "March, 2" }).click();
  await expect(page.getByRole("heading", { name: `March ${year - 1}` })).toBeVisible();
});

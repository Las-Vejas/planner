import { addDays, todayLocal } from "../../src/lib/dates";
import { expect, test } from "./fixtures";

const exam = (title: string, days: number, kind = "EXAM") => ({
  title,
  kind,
  startsAt: `${addDays(todayLocal(), days)}T12:00:00.000Z`,
  subject: { name: "Physics" },
});
const decks = [
  { counts: { new: 5, learn: 1, review: 12 } },
  { counts: { new: 0, learn: 0, review: 6 } },
];
const study = { tests: [exam("Paper 4", 40), exam("Paper 2", 12), exam("Practice", 2, "PAST_PAPER")], timer: null, subjects: ["Physics"] };

/** One subject block that is always on now, and Physics as its subject. */
async function physicsAllDay(sql: Parameters<Parameters<typeof test>[2]>[0]["sql"]) {
  const date = todayLocal();
  await sql`insert into days (date, type) values (${date}, 'study')`;
  await sql`insert into blocks (date, position, start_time, kind, subject_id, duration_min)
    select ${date}, p, s, 'subject', (select id from subjects where name = 'Physics'), 720
    from (values (0, '00:00'), (1, '12:00')) as t(p, s)`;
}

test("Today shows the next exam and the cards due", async ({ page, setApps, addBlocks }) => {
  await setApps({ study, recall: decks });
  await addBlocks([
    { startTime: "00:00", durationMin: 720, kind: "flashcards" },
    { startTime: "12:00", durationMin: 720, kind: "flashcards" },
  ]);
  await page.goto("/");
  const next = page.getByRole("link", { name: "Next exam in Study" });
  await expect(next).toContainText("In 12 days");
  await expect(next).toContainText("Physics, Paper 2");
  await expect(page.getByRole("link", { name: "Cards due in Recall" })).toContainText("5 of them new");
  await expect(page.getByText(/^Now, until .*24 cards due/)).toBeVisible();
  await page.getByRole("link", { name: "Study cards" }).click();
  await expect(page).toHaveURL(/\/recall\/study\/all$/);
});

test("a study block starts Study's timer once", async ({ page, sql, setApps }) => {
  await setApps({ study, recall: decks });
  await physicsAllDay(sql);
  await page.goto("/");
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page).toHaveURL(/\/study\/timer$/);

  await page.goto("/");
  await expect(page.getByText(/Study’s timer is on$/)).toBeVisible();
  await page.getByRole("link", { name: "Open timer" }).click();
  await expect(page).toHaveURL(/\/study\/timer$/);
  expect(await setApps({})).toEqual(["Physics"]);
});

test("Planner's own timer steps in when Study can't start one", async ({ page, sql, setApps }) => {
  await physicsAllDay(sql);
  await page.goto("/");
  await expect(page.getByRole("complementary").getByText("Can’t reach Study")).toBeVisible();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByText(/this timer isn’t saved there/)).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();

  // After noon the finished block was the day's last, so open it again to have one to start.
  await expect.poll(async () => (await sql`select id from blocks where done`).length).toBe(1);
  await sql`update blocks set done = false`;
  await setApps({ study: { ...study, subjects: [] }, recall: [] });
  await page.reload();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByText(/Study has no subject called Physics/)).toBeVisible();
});

test("a refused token is named", async ({ page, setApps }) => {
  await setApps({ study, recall: decks, tokens: false });
  await page.goto("/");
  await expect(page.getByRole("complementary").getByText("Study needs a new token")).toBeVisible();
  await expect(page.getByRole("complementary").getByText("Recall needs a new token")).toBeVisible();
});

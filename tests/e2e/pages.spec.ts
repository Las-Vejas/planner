import { ALL_DAY, expect, test } from "./fixtures";

const PAGES = ["/", "/plan", "/gym", "/piano", "/reading", "/drinks", "/settings"];

for (const path of PAGES) {
  test(`${path} opens and fits the screen`, async ({ page, addBlocks }) => {
    await addBlocks(ALL_DAY);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1, h2").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("ticking a block stays after a reload", async ({ page, addBlocks }) => {
  await addBlocks([...ALL_DAY, { startTime: "12:00", durationMin: 5, kind: "walk" }]);
  await page.goto("/plan");
  const tick = page.getByRole("checkbox", { name: "Mark Walk done" });
  await tick.click();
  await expect(tick).toBeChecked();
  await expect(page.getByRole("button", { name: "Undo last change" })).toBeEnabled();
  await page.reload();
  await expect(tick).toBeChecked();
});

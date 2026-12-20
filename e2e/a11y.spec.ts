import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { cell, grid, open, scrollGridTo } from "./helpers";

// A6 (docs: guide/accessibility): zero axe violations at 100 and 100k rows.
for (const rows of [100, 100_000]) {
  test(`no axe violations with ${rows.toLocaleString()} rows`, async ({
    page,
  }) => {
    await open(page, `?rows=${rows}`);
    await cell(page, 1, 1).click();
    if (rows > 100) await scrollGridTo(page, 40_000 * 32);

    const results = await new AxeBuilder({ page })
      .include('[role="grid"]')
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

// A1 and A2 (docs: guide/accessibility), and the count-truthfulness regression.
test("count-truthfulness: aria counts reflect the data, not the DOM", async ({
  page,
}) => {
  await open(page);
  await expect(grid(page)).toHaveAttribute("aria-rowcount", "100001");
  await expect(grid(page)).toHaveAttribute("aria-colcount", "50");
  expect(await grid(page).locator('[role="row"]').count()).toBeLessThan(60);

  await page.getByLabel("Rows").selectOption("100");
  await expect(grid(page)).toHaveAttribute("aria-rowcount", "101");

  await page.getByLabel("Rows").selectOption("1000000");
  await expect(grid(page)).toHaveAttribute("aria-rowcount", "1000001");
});

test("rows carry absolute aria-rowindex far into the data", async ({
  page,
}) => {
  await open(page);
  await scrollGridTo(page, 77_777 * 32);
  await expect(cell(page, 77_777, 0)).toHaveText("77778");
});

test("a million rows can be scrolled to the very end", async ({ page }) => {
  await open(page, "?rows=1000000");
  await grid(page).evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(cell(page, 999_999, 0)).toBeInViewport();
});

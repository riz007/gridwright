import { expect, test } from "@playwright/test";
import { cell, focusedCell, grid, open, scrollGridTo } from "./helpers";

// A3 (docs: guide/accessibility): the focused cell must survive any amount of scrolling.
test("focus-retention: focus survives scrolling 50,000 rows away", async ({
  page,
}) => {
  await open(page);
  await cell(page, 2, 2).click();
  const before = await focusedCell(page);
  expect(before).toMatchObject({ role: "gridcell", rowindex: 4, colindex: 3 });

  await scrollGridTo(page, 50_000 * 32);

  // Still the same element, not <body>.
  expect(await focusedCell(page)).toEqual(before);
  await expect(cell(page, 50_000, 0)).toBeVisible();
});

test("focus-retention: the next key press brings the focused cell back into view", async ({
  page,
}) => {
  await open(page);
  await cell(page, 2, 2).click();
  await scrollGridTo(page, 50_000 * 32);

  await page.keyboard.press("ArrowDown");

  expect(await focusedCell(page)).toMatchObject({ rowindex: 5, colindex: 3 });
  await expect(cell(page, 3, 2)).toBeInViewport();
});

test("focus-retention: horizontal scroll keeps the focused column", async ({
  page,
}) => {
  await open(page);
  await cell(page, 0, 1).click();
  await scrollGridTo(page, 0, 4000);
  expect(await focusedCell(page)).toMatchObject({ rowindex: 2, colindex: 2 });
});

test("roving tabindex: exactly one tab stop, and Tab leaves the grid", async ({
  page,
}) => {
  await open(page);
  await expect(grid(page).locator('[tabindex="0"]')).toHaveCount(1);

  await cell(page, 4, 3).click();
  await expect(grid(page).locator('[tabindex="0"]')).toHaveCount(1);
  await expect(cell(page, 4, 3)).toHaveAttribute("tabindex", "0");

  await page.keyboard.press("Tab");
  expect(await focusedCell(page)).toBeNull();

  // Shift+Tab comes back to the cell that was last active.
  await page.keyboard.press("Shift+Tab");
  expect(await focusedCell(page)).toMatchObject({ rowindex: 6, colindex: 4 });
});

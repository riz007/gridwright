import { expect, test } from "@playwright/test";
import { cell, focusedCell, open } from "./helpers";

test.beforeEach(async ({ page }) => {
  await open(page);
  await cell(page, 5, 2).click();
});

test("arrows, Home and End move one cell or to the row edges", async ({
  page,
}) => {
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  expect(await focusedCell(page)).toMatchObject({ rowindex: 8, colindex: 4 });

  await page.keyboard.press("End");
  expect(await focusedCell(page)).toMatchObject({ rowindex: 8, colindex: 50 });

  await page.keyboard.press("Home");
  expect(await focusedCell(page)).toMatchObject({ rowindex: 8, colindex: 1 });
});

test("Ctrl+End reaches the last of 100,000 rows; Ctrl+Home the first header cell", async ({
  page,
}) => {
  await page.keyboard.press("ControlOrMeta+End");
  expect(await focusedCell(page)).toMatchObject({
    role: "gridcell",
    rowindex: 100_001,
    colindex: 50,
  });
  await expect(cell(page, 99_999, 49)).toBeInViewport();

  await page.keyboard.press("ControlOrMeta+Home");
  expect(await focusedCell(page)).toMatchObject({
    role: "columnheader",
    rowindex: 1,
    colindex: 1,
  });
});

test("PageDown moves by a viewport of rows and keeps the cell visible", async ({
  page,
}) => {
  await page.keyboard.press("PageDown");
  const after = await focusedCell(page);
  expect(after!.rowindex).toBeGreaterThan(7 + 5);
  await expect(page.locator(":focus")).toBeInViewport();
});

test("Shift+arrows extend the selection without moving focus", async ({
  page,
}) => {
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");

  expect(await focusedCell(page)).toMatchObject({ rowindex: 7, colindex: 3 });
  await expect(
    page.locator('[role="gridcell"][aria-selected="true"]'),
  ).toHaveCount(6);
  await expect(page.getByText("Selected: 6")).toBeVisible();
});

test("Ctrl+Down jumps across the gaps in the sparse Notes column", async ({
  page,
}) => {
  // Notes (column 5) is only filled on every 7th row.
  await cell(page, 0, 5).click();
  await page.keyboard.press("ControlOrMeta+ArrowDown");
  expect(await focusedCell(page)).toMatchObject({
    rowindex: 7 + 2,
    colindex: 6,
  });
});

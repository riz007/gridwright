import { expect, test } from "@playwright/test";
import {
  announcement,
  cell,
  focusedCell,
  grid,
  header,
  open,
  scrollGridTo,
} from "./helpers";

test("header click cycles the sort and announces it", async ({ page }) => {
  await open(page);
  const score = async (row: number) =>
    Number(await cell(page, row, 3).textContent());

  await header(page, 3).click();
  await expect(header(page, 3)).toHaveAttribute("aria-sort", "ascending");
  await expect(announcement(page)).toHaveText("Sorted by Score, ascending");
  expect(await score(0)).toBeLessThanOrEqual(await score(1));
  expect(await score(0)).toBeLessThan(1);

  await header(page, 3).click();
  await expect(header(page, 3)).toHaveAttribute("aria-sort", "descending");
  expect(await score(0)).toBeGreaterThan(99);

  await header(page, 3).click();
  await expect(header(page, 3)).toHaveAttribute("aria-sort", "none");
  await expect(cell(page, 0, 0)).toHaveText("1");
});

test("Enter sorts from the keyboard; Shift+Enter adds a second key", async ({
  page,
}) => {
  await open(page);
  await header(page, 2).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+Enter");
  await expect(header(page, 2)).toHaveAttribute("aria-sort", "ascending");
  await expect(header(page, 3)).toHaveAttribute("aria-sort", "ascending");
  await expect(cell(page, 0, 2)).toHaveText("Bern");
  await expect(cell(page, 1, 2)).toHaveText("Bern");
  expect(await focusedCell(page)).toMatchObject({ role: "columnheader" });
});

test("edits land on the right row while sorted", async ({ page }) => {
  await open(page);
  await header(page, 3).click();
  const id = await cell(page, 4, 0).textContent();
  await cell(page, 4, 1).dblclick();
  await page.keyboard.type("Edited");
  await page.keyboard.press("Enter");
  await header(page, 3).click();
  await header(page, 3).click();
  await scrollGridTo(page, (Number(id) - 1) * 32);
  await expect(cell(page, Number(id) - 1, 1)).toHaveText("Edited");
});

test("count-truthfulness: aria-rowcount follows the filter", async ({
  page,
}) => {
  await open(page);
  await page.getByLabel("City").fill("oslo");
  await expect(cell(page, 0, 2)).toHaveText("Oslo");
  const count = Number(await grid(page).getAttribute("aria-rowcount"));
  expect(count).toBeGreaterThan(5_000);
  expect(count).toBeLessThan(15_000);
  await page.getByLabel("City").fill("");
  await expect(grid(page)).toHaveAttribute("aria-rowcount", "100001");
});

test("focus-retention: focus survives its row being filtered out", async ({
  page,
}) => {
  await open(page);
  await cell(page, 5, 1).click();
  await page.keyboard.press("ControlOrMeta+End");
  // Change the filter without moving focus, as live data would.
  await page.getByLabel("City").evaluate((el: HTMLInputElement) => {
    const { set } = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!;
    set!.call(el, "oslo");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(grid(page)).not.toHaveAttribute("aria-rowcount", "100001");
  const rowCount = Number(await grid(page).getAttribute("aria-rowcount"));
  expect(await focusedCell(page)).toMatchObject({
    role: "gridcell",
    rowindex: rowCount,
    colindex: 50,
  });
});

test("measured heights follow their rows through a sort", async ({ page }) => {
  await open(page, "?rows=100&variable=1");
  await header(page, 3).click();
  await scrollGridTo(page, 200);
  const overlaps = await grid(page).evaluate((el) => {
    const rects = [...el.querySelectorAll('[role="row"][data-index]')]
      .filter((row) => Number(row.getAttribute("data-index")) >= 0)
      .map((row) => row.getBoundingClientRect())
      .sort((a, b) => a.top - b.top);
    return rects.filter(
      (rect, i) => i > 0 && Math.abs(rect.top - rects[i - 1]!.bottom) > 1,
    ).length;
  });
  expect(overlaps).toBeLessThanOrEqual(1); // The focused row may sit apart.
});

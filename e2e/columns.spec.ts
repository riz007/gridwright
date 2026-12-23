import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  announcement,
  cell,
  focusedCell,
  grid,
  header,
  open,
  scrollGridTo,
} from "./helpers";

const box = async (locator: Locator) => (await locator.boundingBox())!;

/** Distance of each pinned cell from the grid edge it is pinned to. */
async function pinOffsets(page: Page, cols: number) {
  const outer = await grid(page).evaluate((el) => {
    const { left } = el.getBoundingClientRect();
    return { left: left + el.clientLeft, width: el.clientWidth };
  });
  const offset = async (col: number) =>
    Math.round((await box(cell(page, 1, col))).x - outer.left);
  return {
    start: [await offset(0), await offset(1)],
    end: [
      outer.width - (await offset(cols - 2)),
      outer.width - (await offset(cols - 1)),
    ],
  };
}

for (const dir of ["ltr", "rtl"]) {
  test(`pinned columns stay at their edges while 500 columns scroll (${dir})`, async ({
    page,
  }) => {
    await open(page, `?rows=100&cols=500&pin=2&dir=${dir}`);
    const sign = dir === "rtl" ? -1 : 1;
    const before = await pinOffsets(page, 500);
    if (dir === "ltr")
      expect(before).toEqual({ start: [0, 90], end: [280, 140] });

    for (const left of [300, 30_000, 1_000_000]) {
      await scrollGridTo(page, 0, sign * left);
      expect(await pinOffsets(page, 500)).toEqual(before);
    }
    // At the far end the last unpinned column is flush with the pinned ones.
    const last = await box(cell(page, 1, 497));
    const pinned = await box(cell(page, 1, 498));
    const gap =
      dir === "ltr"
        ? pinned.x - (last.x + last.width)
        : last.x - (pinned.x + pinned.width);
    expect(Math.abs(gap)).toBeLessThan(1);
  });
}

test("a focused cell is never left behind a pinned column", async ({
  page,
}) => {
  await open(page, "?rows=100&cols=40&pin=2");
  await cell(page, 2, 2).click();
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowLeft");
  expect(await focusedCell(page)).toMatchObject({ colindex: 11 });
  const focused = await box(page.locator(":focus"));
  const pinned = await box(cell(page, 2, 1));
  expect(focused.x).toBeGreaterThanOrEqual(pinned.x + pinned.width - 1);
});

test("RTL: arrow keys follow the visual direction", async ({ page }) => {
  await open(page, "?rows=100&dir=rtl");
  await cell(page, 0, 0).click();
  await page.keyboard.press("ArrowLeft");
  expect(await focusedCell(page)).toMatchObject({ colindex: 2 });
  await page.keyboard.press("End");
  await expect(cell(page, 0, 49)).toBeInViewport();
  expect(await focusedCell(page)).toMatchObject({ colindex: 50 });
});

test("columns resize from the keyboard and by dragging the handle", async ({
  page,
}) => {
  await open(page);
  await header(page, 1).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  expect((await box(header(page, 1))).width).toBe(160);
  await expect(announcement(page)).toHaveText(/Name, 160 pixels wide/);

  const edge = await box(header(page, 1).locator(".resize-handle"));
  await page.mouse.move(edge.x + 3, edge.y + 10);
  await page.mouse.down();
  await page.mouse.move(edge.x + 53, edge.y + 10, { steps: 5 });
  await page.mouse.up();
  expect((await box(header(page, 1))).width).toBe(210);
  expect((await box(cell(page, 3, 1))).width).toBe(210);
  // Letting go of the handle is not a click on the header.
  await expect(header(page, 1)).toHaveAttribute("aria-sort", "none");
});

test("resize-during-scroll: resizing mid-scroll keeps the rows in place", async ({
  page,
}) => {
  await open(page, "?variable=1");
  await scrollGridTo(page, 100_000);
  const rows = () =>
    grid(page).evaluate((el) =>
      [...el.querySelectorAll('[role="row"][data-index]')]
        .map((row) => [
          Number(row.getAttribute("data-index")),
          row.getBoundingClientRect(),
        ])
        .map(([index, rect]) => ({
          index: index as number,
          top: (rect as DOMRect).top,
          bottom: (rect as DOMRect).bottom,
        }))
        .filter((row) => row.index > 0)
        .sort((a, b) => a.index - b.index),
    );

  const handle = await box(header(page, 5).locator(".resize-handle"));
  await page.mouse.move(handle.x + 3, handle.y + 5);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(handle.x + 3 - i * 12, handle.y + 5);
    await grid(page).evaluate((el) => (el.scrollTop += 90));
  }
  await page.mouse.up();
  await scrollGridTo(page, 101_500);

  const placed = await rows();
  expect(placed.length).toBeGreaterThan(10);
  for (let i = 1; i < placed.length; i++) {
    expect(placed[i]!.index).toBe(placed[i - 1]!.index + 1);
    expect(Math.abs(placed[i]!.top - placed[i - 1]!.bottom)).toBeLessThan(1);
  }
});

test("moving a column from the keyboard keeps focus on it", async ({
  page,
}) => {
  await open(page);
  await header(page, 1).focus();
  await page.keyboard.press("ControlOrMeta+Shift+ArrowRight");
  expect(await focusedCell(page)).toMatchObject({
    role: "columnheader",
    colindex: 3,
    text: "Name",
  });
  await expect(announcement(page)).toHaveText("Name moved to position 3 of 50");
  await expect(header(page, 1)).toHaveText("City");
  // And focus still answers to the keyboard there.
  await page.keyboard.press("ArrowRight");
  expect(await focusedCell(page)).toMatchObject({ text: "Score" });
});

test("moving a column by dragging its header", async ({ page }) => {
  await open(page);
  await header(page, 1).dragTo(header(page, 3));
  await expect(header(page, 3)).toHaveText("Name");
  await expect(header(page, 1)).toHaveText("City");
  await expect(header(page, 3)).toHaveAttribute("aria-sort", "none");
});

test("no axe violations with pinned columns, scrolled both ways", async ({
  page,
}) => {
  await open(page, "?cols=200&pin=2");
  await header(page, 3).click();
  await scrollGridTo(page, 60_000, 5_000);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

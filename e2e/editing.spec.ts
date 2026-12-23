import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { announcement, cell, focusedCell, open, scrollGridTo } from "./helpers";

test.beforeEach(async ({ page }) => {
  await open(page);
});

test("Enter edits, Enter commits and moves down", async ({ page }) => {
  await cell(page, 3, 1).click();
  const before = await cell(page, 3, 1).textContent();
  await page.keyboard.press("Enter");
  await expect(page.locator(":focus")).toHaveValue(before!);

  await page.keyboard.type("Edsger Dijkstra");
  await page.keyboard.press("Enter");
  await expect(cell(page, 3, 1)).toHaveText("Edsger Dijkstra");
  expect(await focusedCell(page)).toMatchObject({ rowindex: 6, colindex: 2 });
  await expect(announcement(page)).toHaveText("Edit saved");
});

test("Tab commits and moves right; arrows move the caret, not the cell", async ({
  page,
}) => {
  await cell(page, 3, 1).click();
  await page.keyboard.press("F2");
  await page.keyboard.type("ab");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("X");
  await page.keyboard.press("Tab");
  await expect(cell(page, 3, 1)).toHaveText("aXb");
  expect(await focusedCell(page)).toMatchObject({ rowindex: 5, colindex: 3 });
});

test("Escape restores the value and gives focus back to the cell", async ({
  page,
}) => {
  const before = await cell(page, 3, 1).textContent();
  await cell(page, 3, 1).dblclick();
  await page.keyboard.type("nope");
  await page.keyboard.press("Escape");
  await expect(cell(page, 3, 1)).toHaveText(before!);
  expect(await focusedCell(page)).toMatchObject({ rowindex: 5, colindex: 2 });
  await expect(announcement(page)).toHaveText("Edit cancelled");
});

for (const modifier of [undefined, "Shift"] as const) {
  test(`${modifier ?? "Plain"} click on another cell commits`, async ({
    page,
  }) => {
    await cell(page, 3, 1).dblclick();
    await page.keyboard.type("clicked away");
    await cell(page, 6, 2).click(modifier ? { modifiers: [modifier] } : {});
    await expect(cell(page, 3, 1)).toHaveText("clicked away");
    await expect(page.locator(".cell-editor")).toHaveCount(0);
    expect((await focusedCell(page))?.role).toBe("gridcell");
  });
}

test("focusing something outside the grid commits and stays there", async ({
  page,
}) => {
  await cell(page, 3, 1).dblclick();
  await page.keyboard.type("left the grid");
  await page.getByLabel("City").click();
  await expect(cell(page, 3, 1)).toHaveText("left the grid");
  await expect(page.getByLabel("City")).toBeFocused();
});

test("an open editor survives scrolling away", async ({ page }) => {
  await cell(page, 3, 1).dblclick();
  await page.keyboard.type("still ");
  await scrollGridTo(page, 1_000_000);
  await page.keyboard.type("here");
  await page.keyboard.press("Enter");
  await expect(cell(page, 3, 1)).toHaveText("still here");
});

test("read-only cells say so and don't open", async ({ page }) => {
  await expect(cell(page, 3, 0)).toHaveAttribute("aria-readonly", "true");
  await expect(cell(page, 3, 1)).toHaveAttribute("aria-readonly", "false");
  await cell(page, 3, 0).dblclick();
  await page.keyboard.press("Enter");
  await expect(page.locator(".cell-editor")).toHaveCount(0);
});

test("no axe violations while editing", async ({ page }) => {
  await cell(page, 3, 1).dblclick();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

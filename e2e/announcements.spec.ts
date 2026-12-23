import { expect, test } from "@playwright/test";
import { announcement, cell, focusedCell, open } from "./helpers";

test("selection size is announced, moving to a single cell is not", async ({
  page,
}) => {
  await open(page);
  await cell(page, 2, 2).click();
  await page.keyboard.press("ArrowDown");
  await expect(announcement(page)).toHaveText("");

  await page.keyboard.press("Shift+ArrowDown");
  await expect(announcement(page)).toHaveText("2 cells selected");
  await page.keyboard.press("Shift+ArrowUp");
  await expect(announcement(page)).toHaveText("1 cell selected");
});

test("a held key announces at most twice a second, ending on the final size", async ({
  page,
}) => {
  await open(page);
  await cell(page, 0, 2).click();
  await announcement(page).evaluate((el) => {
    const log: number[] = [];
    (window as unknown as { __said: number[] }).__said = log;
    new MutationObserver(() => log.push(performance.now())).observe(el, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Shift+ArrowDown");
    await page.waitForTimeout(30);
  }
  await expect(announcement(page)).toHaveText("41 cells selected");
  const said = await page.evaluate(
    () => (window as unknown as { __said: number[] }).__said,
  );
  expect(said.length).toBeGreaterThan(2);
  for (let i = 1; i < said.length; i++)
    expect(said[i]! - said[i - 1]!).toBeGreaterThan(450);
});

test("copying a multi-range selection says only the first was copied", async ({
  page,
}) => {
  await open(page);
  await cell(page, 1, 1).click();
  await cell(page, 4, 4).click({ modifiers: ["ControlOrMeta"] });
  await page.keyboard.press("ControlOrMeta+C");
  await expect(announcement(page)).toHaveText(
    "Copied the first selected range only",
  );
});

// A7: even a page that asks for smooth scrolling must not get it from the grid.
test("reduced motion: keyboard navigation never animates the scroll", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.addStyleTag({ content: ".grid { scroll-behavior: smooth }" });
  await cell(page, 0, 0).click();
  const positions = await page.evaluate(async () => {
    const el = document.querySelector('[role="grid"]')!;
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "End",
        ctrlKey: true,
        bubbles: true,
      }),
    );
    const at = [el.scrollTop];
    for (let i = 0; i < 5; i++) {
      await new Promise(requestAnimationFrame);
      at.push(el.scrollTop);
    }
    return at;
  });
  expect(positions[0]).toBeGreaterThan(3_000_000);
  expect(new Set(positions).size).toBe(1);
});

test("dragging with the mouse selects a range", async ({ page }) => {
  await open(page);
  await cell(page, 2, 1).hover();
  await page.mouse.down();
  await cell(page, 4, 2).hover();
  await cell(page, 5, 3).hover();
  await page.mouse.up();
  await cell(page, 8, 4).hover();
  await expect(
    page.locator('[role="gridcell"][aria-selected="true"]'),
  ).toHaveCount(12);
  expect(await focusedCell(page)).toMatchObject({ rowindex: 4, colindex: 2 });
});

import type { Locator, Page } from "@playwright/test";

export const grid = (page: Page) =>
  page.getByRole("grid", { name: "Generated people" });

/** The body cell at 0-based (row, col), located by its ARIA indices. */
export function cell(page: Page, row: number, col: number): Locator {
  return grid(page)
    .locator(`[role="row"][aria-rowindex="${row + 2}"]`)
    .locator(`[role="gridcell"][aria-colindex="${col + 1}"]`);
}

export async function open(page: Page, query = "") {
  await page.goto(`/${query}`);
  await cell(page, 0, 0).waitFor();
}

/** Let scroll events, React commits and ResizeObserver callbacks land. */
export async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(resolve, 30)),
        ),
      ),
  );
}

export async function scrollGridTo(page: Page, top: number, left = 0) {
  await grid(page).evaluate(
    (el, [t, l]) => {
      el.scrollTop = t!;
      el.scrollLeft = l!;
    },
    [top, left],
  );
  await settle(page);
}

export async function focusedCell(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    return {
      role: el.getAttribute("role"),
      rowindex: Number(
        el.closest('[role="row"]')?.getAttribute("aria-rowindex"),
      ),
      colindex: Number(el.getAttribute("aria-colindex")),
      text: el.textContent,
    };
  });
}

export const header = (page: Page, col: number): Locator =>
  grid(page).locator(`[role="columnheader"][aria-colindex="${col + 1}"]`);

/** The live region's text, without the padding that makes repeats differ. */
export const announcement = (page: Page) => page.getByRole("status");

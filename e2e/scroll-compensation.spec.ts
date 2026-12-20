import { expect, test } from "@playwright/test";
import { grid, open, scrollGridTo, settle } from "./helpers";

// SPEC §13: measuring a row above the viewport must not shift visible content.
//
// Rows start at a 32px estimate; rows with long notes measure taller. Scrolling
// up in small steps renders each row in the overscan band *above* the viewport
// before it scrolls into view, so it is measured while above the scroll
// position. Without compensation every such correction pushes the visible
// rows down, and returning by the same distance lands somewhere else.
test("scroll-compensation: content stays put while rows above are measured", async ({
  page,
}) => {
  await open(page, "?variable=1");
  await scrollGridTo(page, 200_000);

  const watched = await grid(page).evaluate((el) => {
    const rows = [...el.querySelectorAll('[role="row"]')].map((r) =>
      Number(r.getAttribute("aria-rowindex")),
    );
    return rows.filter((i) => i > 1).sort((a, b) => a - b)[8]!;
  });
  const offsetOfWatched = () =>
    grid(page).evaluate((el, index) => {
      const row = el.querySelector(`[role="row"][aria-rowindex="${index}"]`)!;
      return Math.round(
        row.getBoundingClientRect().top - el.getBoundingClientRect().top,
      );
    }, watched);
  const scrollBy = async (delta: number) => {
    await grid(page).evaluate((el, d) => (el.scrollTop += d), delta);
    await settle(page);
  };

  const before = await offsetOfWatched();
  const start = await grid(page).evaluate((el) => el.scrollTop);

  for (let i = 0; i < 40; i++) await scrollBy(-40);
  const corrected =
    (await grid(page).evaluate((el) => el.scrollTop)) - (start - 40 * 40);
  // Guard against a vacuous pass: some rows above really were corrected.
  expect(corrected).toBeGreaterThan(0);

  for (let i = 0; i < 40; i++) await scrollBy(40);
  expect(await offsetOfWatched()).toBe(before);
});

// Chrome reports this as a window "error" event rather than an exception, so
// error trackers in real apps (Sentry and the like) pick it up as a crash.
test("measuring rows does not trip the ResizeObserver loop error", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const errors: string[] = [];
    (window as unknown as { __errors: string[] }).__errors = errors;
    window.addEventListener("error", (event) => errors.push(event.message));
  });
  await open(page, "?variable=1");

  // Jumps land on unmeasured rows; steps measure rows in the overscan band.
  for (const top of [50_000, 120_000, 400_000, 90_000]) {
    await scrollGridTo(page, top);
    for (let i = 0; i < 10; i++) {
      await grid(page).evaluate((el) => (el.scrollTop -= 60));
      await settle(page);
    }
  }

  const errors = await page.evaluate(
    () => (window as unknown as { __errors: string[] }).__errors,
  );
  expect(errors).toEqual([]);
});

import { expect, test, type Page } from "@playwright/test";
import { cell, open } from "./helpers";

/** Dispatch a paste event carrying `text`, as the browser would. */
async function paste(page: Page, text: string) {
  await page.evaluate((data) => {
    const transfer = new DataTransfer();
    transfer.setData("text/plain", data);
    document.activeElement!.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true }),
    );
  }, text);
}

test("copy writes Excel-style TSV and an HTML table", async ({ page }) => {
  await open(page);
  await cell(page, 0, 0).click();
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");

  const copied = await page.evaluate(() => {
    const transfer = new DataTransfer();
    document.activeElement!.dispatchEvent(
      new ClipboardEvent("copy", { clipboardData: transfer, bubbles: true }),
    );
    return {
      text: transfer.getData("text/plain"),
      html: transfer.getData("text/html"),
    };
  });

  const name1 = await cell(page, 0, 1).textContent();
  const name2 = await cell(page, 1, 1).textContent();
  expect(copied.text).toBe(`1\t${name1}\r\n2\t${name2}`);
  expect(copied.html).toContain(`<tr><td>1</td><td>${name1}</td></tr>`);
});

test("paste-embedded-newline: a quoted multi-line field lands in one cell", async ({
  page,
}) => {
  await open(page);
  await cell(page, 10, 1).click();
  await paste(page, '"first line\nsecond line"\tnext\r\nrow two\t');

  await expect(cell(page, 10, 1)).toHaveText("first line\nsecond line");
  await expect(cell(page, 10, 2)).toHaveText("next");
  await expect(cell(page, 11, 1)).toHaveText("row two");
  await expect(cell(page, 11, 2)).toHaveText("");
  await expect(cell(page, 12, 1)).not.toHaveText("");
});

test("pasting one value into a selected range fills the range", async ({
  page,
}) => {
  await open(page);
  await cell(page, 3, 3).click();
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await paste(page, "42");

  for (const row of [3, 4, 5])
    await expect(cell(page, row, 3)).toHaveText("42");
  await expect(cell(page, 6, 3)).not.toHaveText("42");
});

test("real clipboard round trip through the system clipboard", async ({
  page,
}) => {
  await open(page);
  await cell(page, 20, 1).click();
  await page.keyboard.press("Shift+ArrowRight");
  const values = [
    await cell(page, 20, 1).textContent(),
    await cell(page, 20, 2).textContent(),
  ];

  await page.keyboard.press("ControlOrMeta+C");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    values.join("\t"),
  );

  await cell(page, 30, 1).click();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(cell(page, 30, 1)).toHaveText(values[0]!);
  await expect(cell(page, 30, 2)).toHaveText(values[1]!);
});

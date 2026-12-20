import { expect, it } from "vitest";
import { serializeHtml } from "./html";

it("builds a table, escapes markup and keeps line breaks", () => {
  expect(
    serializeHtml([
      ["<b>", "a & b"],
      ["two\nlines", '"q"'],
    ]),
  ).toBe(
    "<table><tbody><tr><td>&lt;b&gt;</td><td>a &amp; b</td></tr>" +
      "<tr><td>two<br>lines</td><td>&quot;q&quot;</td></tr></tbody></table>",
  );
});

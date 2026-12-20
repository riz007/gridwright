const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ESCAPES[ch]!);
}

/**
 * A plain `<table>` for rich paste targets (Word, mail clients, Docs). Line
 * breaks inside a cell become `<br>` so they survive.
 */
export function serializeHtml(rows: readonly (readonly string[])[]): string {
  const body = rows
    .map(
      (row) =>
        `<tr>${row.map((value) => `<td>${escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>")}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<table><tbody>${body}</tbody></table>`;
}

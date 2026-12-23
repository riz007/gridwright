import type { SortDirection } from "@gridwright-js/core";

/** Everything the grid says through its live region. Override to translate. */
export interface GridMessages {
  selection(cells: number): string;
  sorted(column: string, direction: SortDirection | null): string;
  editSaved(): string;
  editCancelled(): string;
  copyTruncated(): string;
  columnMoved(column: string, position: number, total: number): string;
  columnResized(column: string, width: number): string;
}

const count = (n: number) => n.toLocaleString("en-US");

export const defaultMessages: GridMessages = {
  selection: (cells) =>
    cells === 1 ? "1 cell selected" : `${count(cells)} cells selected`,
  sorted: (column, direction) =>
    direction === null
      ? `${column}, not sorted`
      : `Sorted by ${column}, ${direction === "asc" ? "ascending" : "descending"}`,
  editSaved: () => "Edit saved",
  editCancelled: () => "Edit cancelled",
  copyTruncated: () => "Copied the first selected range only",
  columnMoved: (column, position, total) =>
    `${column} moved to position ${position} of ${total}`,
  columnResized: (column, width) => `${column}, ${width} pixels wide`,
};

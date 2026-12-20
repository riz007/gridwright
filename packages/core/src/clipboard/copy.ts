import { toRect, type Selection } from "../selection";
import type { CellRect } from "../types";
import { serializeHtml } from "./html";
import { serializeTsv } from "./tsv";

export type CellValueGetter = (row: number, col: number) => string;

export interface CopyPayload {
  text: string;
  html: string;
  rect: CellRect;
  /** True when the selection had more than one range and only the first was copied. */
  truncated: boolean;
}

export function readRect(
  rect: CellRect,
  getValue: CellValueGetter,
): string[][] {
  const rows: string[][] = [];
  for (let row = rect.top; row <= rect.bottom; row++) {
    const values: string[] = [];
    for (let col = rect.left; col <= rect.right; col++)
      values.push(getValue(row, col));
    rows.push(values);
  }
  return rows;
}

/**
 * Serialize a selection for the clipboard. Disjoint selections can't be
 * represented as one table, so only the first range is copied and the result
 * says so; the caller is expected to announce it.
 */
export function copySelection(
  selection: Selection,
  getValue: CellValueGetter,
): CopyPayload | null {
  const first = selection[0];
  if (!first) return null;
  const rect = toRect(first);
  const rows = readRect(rect, getValue);
  return {
    text: serializeTsv(rows),
    html: serializeHtml(rows),
    rect,
    truncated: selection.length > 1,
  };
}

import type { CellAddress, CellRange, CellRect } from "../types";

/**
 * Ordered list of ranges. The last range is the "current" one: Shift+arrow
 * extends it, Ctrl+click appends a new one. Never enumerates cells.
 */
export type Selection = readonly CellRange[];

export const emptySelection: Selection = [];

export function toRect({ anchor, focus }: CellRange): CellRect {
  return {
    top: Math.min(anchor.row, focus.row),
    bottom: Math.max(anchor.row, focus.row),
    left: Math.min(anchor.col, focus.col),
    right: Math.max(anchor.col, focus.col),
  };
}

export function selectCell(cell: CellAddress): Selection {
  return [{ anchor: cell, focus: cell }];
}

/** Ctrl/Cmd+click: start a new, disjoint range while keeping the others. */
export function addRange(selection: Selection, cell: CellAddress): Selection {
  return [...selection, { anchor: cell, focus: cell }];
}

/** Shift+click / Shift+arrow: move the focus end of the current range. */
export function extendTo(selection: Selection, cell: CellAddress): Selection {
  const current = selection.at(-1);
  if (!current) return selectCell(cell);
  return [...selection.slice(0, -1), { anchor: current.anchor, focus: cell }];
}

export function selectRows(
  fromRow: number,
  toRow: number,
  colCount: number,
): Selection {
  if (colCount <= 0) return emptySelection;
  return [
    {
      anchor: { row: fromRow, col: 0 },
      focus: { row: toRow, col: colCount - 1 },
    },
  ];
}

export function selectColumns(
  fromCol: number,
  toCol: number,
  rowCount: number,
): Selection {
  if (rowCount <= 0) return emptySelection;
  return [
    {
      anchor: { row: 0, col: fromCol },
      focus: { row: rowCount - 1, col: toCol },
    },
  ];
}

export function selectAll(rowCount: number, colCount: number): Selection {
  if (rowCount <= 0 || colCount <= 0) return emptySelection;
  return [
    {
      anchor: { row: 0, col: 0 },
      focus: { row: rowCount - 1, col: colCount - 1 },
    },
  ];
}

export function contains(
  selection: Selection,
  { row, col }: CellAddress,
): boolean {
  for (const range of selection) {
    const r = toRect(range);
    if (row >= r.top && row <= r.bottom && col >= r.left && col <= r.right)
      return true;
  }
  return false;
}

export function isRowSelected(
  selection: Selection,
  row: number,
  colCount: number,
): boolean {
  return selection.some((range) => {
    const r = toRect(range);
    return (
      row >= r.top && row <= r.bottom && r.left === 0 && r.right >= colCount - 1
    );
  });
}

/**
 * Number of distinct cells covered, counting overlaps once. Disjoint ranges
 * can overlap (Ctrl+click inside an existing range), so a plain sum lies.
 * Coordinate-compressed sweep: O(k² log k) for k ranges, and k is tiny.
 */
export function countCells(selection: Selection): number {
  if (selection.length === 0) return 0;
  if (selection.length === 1) {
    const r = toRect(selection[0]!);
    return (r.bottom - r.top + 1) * (r.right - r.left + 1);
  }
  const rects = selection.map(toRect);
  const rowEdges = uniqueSorted(rects.flatMap((r) => [r.top, r.bottom + 1]));
  let total = 0;
  for (let i = 0; i < rowEdges.length - 1; i++) {
    const top = rowEdges[i]!;
    const height = rowEdges[i + 1]! - top;
    const spans = rects
      .filter((r) => r.top <= top && r.bottom >= top)
      .map((r) => [r.left, r.right + 1] as const)
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let run: [start: number, end: number] | undefined;
    for (const [left, right] of spans) {
      if (run && left <= run[1]) {
        run[1] = Math.max(run[1], right);
        continue;
      }
      if (run) covered += run[1] - run[0];
      run = [left, right];
    }
    if (run) covered += run[1] - run[0];
    total += covered * height;
  }
  return total;
}

function uniqueSorted(values: number[]) {
  return [...new Set(values)].sort((a, b) => a - b);
}

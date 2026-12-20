import type { CellChange, CellRect } from "../types";

export interface PasteBounds {
  rowCount: number;
  colCount: number;
}

/**
 * Work out which cells a pasted block lands on.
 *
 * - A single-cell target: the block expands down and right from it.
 * - A target smaller than the block in either direction: the whole block is
 *   pasted from the target's top-left, spilling past the target.
 * - A target that is an exact multiple of the block in both directions: the
 *   block is tiled to fill it (Excel does this).
 * - Anything else: the block is pasted once, which keeps it inside the target.
 *
 * Changes never extend past the grid. Ragged rows are padded with ''.
 */
export function resolvePaste(
  payload: readonly (readonly string[])[],
  target: CellRect,
  bounds: PasteBounds,
): CellChange[] {
  const blockRows = payload.length;
  const blockCols = payload.reduce((max, row) => Math.max(max, row.length), 0);
  if (blockRows === 0 || blockCols === 0) return [];

  const targetRows = target.bottom - target.top + 1;
  const targetCols = target.right - target.left + 1;
  const tiles = targetRows % blockRows === 0 && targetCols % blockCols === 0;

  const height = tiles ? targetRows : blockRows;
  const width = tiles ? targetCols : blockCols;
  const bottom = Math.min(target.top + height, bounds.rowCount);
  const right = Math.min(target.left + width, bounds.colCount);

  const changes: CellChange[] = [];
  for (let row = target.top; row < bottom; row++) {
    const source = payload[(row - target.top) % blockRows]!;
    for (let col = target.left; col < right; col++) {
      changes.push({
        row,
        col,
        value: source[(col - target.left) % blockCols] ?? "",
      });
    }
  }
  return changes;
}

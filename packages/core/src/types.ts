export type RowId = string | number;
export type ColumnId = string;

/**
 * A cell position by absolute index. `row` indexes the full dataset and `col`
 * the visible column order; neither has anything to do with what is mounted.
 * Header rows use negative row indices: with one header row it is `row: -1`.
 */
export interface CellAddress {
  row: number;
  col: number;
}

export interface CellRange {
  /** Where the selection started. */
  anchor: CellAddress;
  /** Where it currently extends to. */
  focus: CellAddress;
}

/** A range normalised to inclusive edges. */
export interface CellRect {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export interface CellChange {
  row: number;
  col: number;
  value: string;
}

import {
  createRowOrder,
  type RowOrder,
  type RowOrderOptions,
} from "@gridwright-js/core";
import { useMemo } from "react";

export interface RowOrderResult {
  /** Spread into the `useGrid` options. */
  layout: { rowCount: number; rowOrder: RowOrder | null };
  /** The data row shown at a grid row. */
  toDataRow(row: number): number;
}

/**
 * Sorting and filtering as a mapping from grid rows to data rows. Your data is
 * not copied or reordered. Recomputes when an option changes identity, so keep
 * `sort`, `getSortValue` and `filter` stable.
 */
export function useRowOrder({
  rowCount,
  sort,
  getSortValue,
  filter,
}: RowOrderOptions): RowOrderResult {
  return useMemo(() => {
    const rowOrder = createRowOrder({
      rowCount,
      ...(sort && { sort }),
      ...(getSortValue && { getSortValue }),
      filter,
    });
    return {
      layout: { rowCount: rowOrder?.length ?? rowCount, rowOrder },
      toDataRow: (row) => (rowOrder ? (rowOrder[row] ?? -1) : row),
    };
  }, [rowCount, sort, getSortValue, filter]);
}

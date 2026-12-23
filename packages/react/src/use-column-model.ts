import {
  layoutColumns,
  moveColumn,
  pinColumn,
  resizeColumn,
  setColumnHidden,
  type ColumnDef,
  type ColumnId,
  type ColumnLayout,
  type ColumnPin,
} from "@gridwright-js/core";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";

export interface ColumnModel<C extends ColumnDef = ColumnDef> {
  /** Every column, hidden ones included, in order. Save this to restore a layout. */
  all: readonly C[];
  /** What is on screen: `visible[col]` is the column at grid index `col`. */
  visible: readonly C[];
  /** Spread into the `useGrid` options. */
  layout: ColumnLayout;
  setColumns: Dispatch<SetStateAction<readonly C[]>>;
  resize(id: ColumnId, width: number): void;
  /** Move to a visible index, within the column's own pin group. */
  move(id: ColumnId, toIndex: number): void;
  pin(id: ColumnId, pin: ColumnPin | undefined): void;
  setHidden(id: ColumnId, hidden: boolean): void;
}

/** Column order, widths, pinning and visibility as React state. */
export function useColumnModel<C extends ColumnDef>(
  initial: readonly C[] | (() => readonly C[]),
): ColumnModel<C> {
  const [all, setColumns] = useState(initial);
  return useMemo(
    () => ({
      all,
      ...layoutColumns(all),
      setColumns,
      resize: (id, width) => setColumns((c) => resizeColumn(c, id, width)),
      move: (id, toIndex) => setColumns((c) => moveColumn(c, id, toIndex)),
      pin: (id, pin) => setColumns((c) => pinColumn(c, id, pin)),
      setHidden: (id, hidden) =>
        setColumns((c) => setColumnHidden(c, id, hidden)),
    }),
    [all],
  );
}

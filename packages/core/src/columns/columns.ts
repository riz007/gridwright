import type { ColumnId } from "../types";

/** Which edge a column sticks to. Logical, so `start` is the right in RTL. */
export type ColumnPin = "start" | "end";

export interface ColumnDef {
  id: ColumnId;
  /** Width in px. */
  width: number;
  /** Lower bound when resizing. Default 40. */
  minWidth?: number;
  maxWidth?: number;
  pin?: ColumnPin | undefined;
  hidden?: boolean;
}

/** The part of the grid options that describes columns; spread it into them. */
export interface ColumnLayout {
  columnCount: number;
  columnWidth: (col: number) => number;
  columnIds: readonly ColumnId[];
  pinnedStart: number;
  pinnedEnd: number;
}

const DEFAULT_MIN_WIDTH = 40;

/**
 * Turn column definitions into what is on screen: hidden columns dropped,
 * pinned ones moved to their edge. `visible[col]` is the column at grid index
 * `col`.
 */
export function layoutColumns<C extends ColumnDef>(
  columns: readonly C[],
): { visible: readonly C[]; layout: ColumnLayout } {
  const shown = columns.filter((column) => !column.hidden);
  const start = shown.filter((column) => column.pin === "start");
  const end = shown.filter((column) => column.pin === "end");
  const visible = [...start, ...shown.filter((column) => !column.pin), ...end];
  return {
    visible,
    layout: {
      columnCount: visible.length,
      columnWidth: (col) => visible[col]!.width,
      columnIds: visible.map((column) => column.id),
      pinnedStart: start.length,
      pinnedEnd: end.length,
    },
  };
}

export function resizeColumn<C extends ColumnDef>(
  columns: readonly C[],
  id: ColumnId,
  width: number,
): readonly C[] {
  return update(columns, id, (column) => {
    const min = column.minWidth ?? DEFAULT_MIN_WIDTH;
    const max = column.maxWidth ?? Number.POSITIVE_INFINITY;
    const next = Math.round(Math.min(Math.max(width, min), max));
    return next === column.width ? column : { ...column, width: next };
  });
}

export function pinColumn<C extends ColumnDef>(
  columns: readonly C[],
  id: ColumnId,
  pin: ColumnPin | undefined,
): readonly C[] {
  return update(columns, id, (column) =>
    column.pin === pin ? column : { ...column, pin },
  );
}

export function setColumnHidden<C extends ColumnDef>(
  columns: readonly C[],
  id: ColumnId,
  hidden: boolean,
): readonly C[] {
  return update(columns, id, (column) =>
    Boolean(column.hidden) === hidden ? column : { ...column, hidden },
  );
}

/**
 * Move a column to a visible index. A column stays in its own group (pinned
 * start, unpinned, pinned end), so an index outside the group stops at its
 * edge. Hidden columns keep their place in the list.
 */
export function moveColumn<C extends ColumnDef>(
  columns: readonly C[],
  id: ColumnId,
  toIndex: number,
): readonly C[] {
  const moving = columns.find((column) => column.id === id);
  if (!moving || moving.hidden) return columns;
  const { visible } = layoutColumns(columns);
  const group = visible.filter((column) => column.pin === moving.pin);
  const target =
    group[
      Math.min(
        Math.max(toIndex - visible.indexOf(group[0]!), 0),
        group.length - 1,
      )
    ]!;
  if (target === moving) return columns;

  const from = columns.indexOf(moving);
  const to = columns.indexOf(target);
  const next = columns.filter((column) => column !== moving);
  next.splice(from < to ? next.indexOf(target) + 1 : to, 0, moving);
  return next;
}

/** Returns the same array when nothing changed, so React can skip the render. */
function update<C extends ColumnDef>(
  columns: readonly C[],
  id: ColumnId,
  change: (column: C) => C,
): readonly C[] {
  const current = columns.find((column) => column.id === id);
  if (!current) return columns;
  const changed = change(current);
  if (changed === current) return columns;
  return columns.map((column) => (column === current ? changed : column));
}

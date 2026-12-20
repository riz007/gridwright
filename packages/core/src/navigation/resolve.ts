import type { CellAddress } from "../types";

/** The parts of a KeyboardEvent the resolver cares about. */
export interface KeyInput {
  key: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export interface GridBounds {
  rowCount: number;
  colCount: number;
  /** Header rows are addressed as rows -headerRowCount .. -1. Default 1. */
  headerRowCount?: number;
  /** Whole rows that fit in the viewport; PageUp/PageDown move by this. */
  pageSize: number;
}

export interface NavigationState {
  /** The focused cell. DOM focus follows this. */
  active: CellAddress;
  /**
   * The far corner of the current selection range. Equal to `active` when
   * nothing is extended. Shift+arrows move this and leave `active` alone,
   * which is how spreadsheets behave.
   */
  extent: CellAddress;
  editing: boolean;
}

export type NavigationAction =
  | { type: "move"; to: CellAddress }
  | { type: "extend"; to: CellAddress }
  | { type: "select-all" }
  | { type: "select-row" }
  | { type: "select-column" }
  | { type: "edit-start" }
  | { type: "edit-cancel" }
  | { type: "edit-commit"; to: CellAddress };

export interface ResolveOptions {
  /**
   * Needed for Ctrl+arrow, which jumps to the edge of the current block of
   * filled cells like Excel does. Without it Ctrl+arrow goes to the grid edge.
   */
  isEmpty?: (cell: CellAddress) => boolean;
}

const ARROWS: Record<string, readonly [dRow: number, dCol: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/**
 * Turn a key press into what the grid should do, or `null` if the grid should
 * leave the event alone (no preventDefault). Pure: no DOM, no framework.
 *
 * Ctrl/Cmd+C, X and V deliberately resolve to `null`. Clipboard access goes
 * through the native copy/cut/paste events, which are the only way to read
 * the clipboard synchronously without a permission prompt.
 */
export function resolve(
  state: NavigationState,
  input: KeyInput,
  bounds: GridBounds,
  options: ResolveOptions = {},
): NavigationAction | null {
  const { rowCount, colCount } = bounds;
  if (colCount <= 0) return null;
  if (input.altKey) return null;

  const minRow = -(bounds.headerRowCount ?? 1);
  const maxRow = rowCount - 1;
  const lastCol = colCount - 1;
  const mod = Boolean(input.ctrlKey || input.metaKey);
  const shift = Boolean(input.shiftKey);
  const { active, extent } = state;
  const inBody = active.row >= 0;

  if (state.editing) {
    switch (input.key) {
      case "Escape":
        return { type: "edit-cancel" };
      case "Enter":
        return {
          type: "edit-commit",
          to: {
            row: clamp(active.row + (shift ? -1 : 1), 0, maxRow),
            col: active.col,
          },
        };
      case "Tab":
        return {
          type: "edit-commit",
          to: {
            row: active.row,
            col: clamp(active.col + (shift ? -1 : 1), 0, lastCol),
          },
        };
      default:
        return null;
    }
  }

  const arrow = ARROWS[input.key];
  if (arrow) {
    const [dRow, dCol] = arrow;
    if (shift) {
      if (!inBody || rowCount === 0) return null;
      const to = mod
        ? jumpToEdge(extent, dRow, dCol, 0, maxRow, lastCol, options.isEmpty)
        : {
            row: clamp(extent.row + dRow, 0, maxRow),
            col: clamp(extent.col + dCol, 0, lastCol),
          };
      return { type: "extend", to };
    }
    const lowRow = inBody ? 0 : minRow;
    const to = mod
      ? jumpToEdge(
          active,
          dRow,
          dCol,
          lowRow,
          maxRow,
          lastCol,
          inBody ? options.isEmpty : undefined,
        )
      : {
          row: clamp(active.row + dRow, minRow, maxRow),
          col: clamp(active.col + dCol, 0, lastCol),
        };
    return { type: "move", to };
  }

  switch (input.key) {
    case "Home":
    case "End": {
      const toEnd = input.key === "End";
      if (mod && shift) {
        if (!inBody || rowCount === 0) return null;
        return {
          type: "extend",
          to: toEnd ? { row: maxRow, col: lastCol } : { row: 0, col: 0 },
        };
      }
      if (mod) {
        const to = toEnd
          ? { row: Math.max(maxRow, minRow), col: lastCol }
          : { row: minRow, col: 0 };
        return { type: "move", to };
      }
      if (shift) {
        if (!inBody) return null;
        return {
          type: "extend",
          to: { row: extent.row, col: toEnd ? lastCol : 0 },
        };
      }
      return {
        type: "move",
        to: { row: active.row, col: toEnd ? lastCol : 0 },
      };
    }

    case "PageUp":
    case "PageDown": {
      const delta =
        Math.max(1, bounds.pageSize) * (input.key === "PageUp" ? -1 : 1);
      if (shift) {
        if (!inBody || rowCount === 0) return null;
        return {
          type: "extend",
          to: { row: clamp(extent.row + delta, 0, maxRow), col: extent.col },
        };
      }
      // Paging stays inside the body; the header is one ArrowUp away.
      const lowRow = inBody ? 0 : minRow;
      return {
        type: "move",
        to: { row: clamp(active.row + delta, lowRow, maxRow), col: active.col },
      };
    }

    case " ":
      if (!inBody) return null;
      if (mod && !shift) return { type: "select-column" };
      if (shift && !mod) return { type: "select-row" };
      return null;

    case "a":
    case "A":
      return mod && !shift ? { type: "select-all" } : null;

    case "Enter":
    case "F2":
      return inBody && !mod && !shift ? { type: "edit-start" } : null;

    default:
      return null;
  }
}

/**
 * Excel's Ctrl+arrow. From a filled cell whose neighbour is filled, go to the
 * last filled cell of that block; otherwise go to the next filled cell. Stops
 * at the grid edge either way.
 */
function jumpToEdge(
  from: CellAddress,
  dRow: number,
  dCol: number,
  minRow: number,
  maxRow: number,
  lastCol: number,
  isEmpty: ((cell: CellAddress) => boolean) | undefined,
): CellAddress {
  if (!isEmpty) {
    return {
      row: dRow === 0 ? from.row : dRow < 0 ? minRow : maxRow,
      col: dCol === 0 ? from.col : dCol < 0 ? 0 : lastCol,
    };
  }

  const inside = (c: CellAddress) =>
    c.row >= minRow && c.row <= maxRow && c.col >= 0 && c.col <= lastCol;
  const step = (c: CellAddress) => ({ row: c.row + dRow, col: c.col + dCol });

  let cursor = step(from);
  if (!inside(cursor)) return from;

  if (!isEmpty(from) && !isEmpty(cursor)) {
    for (
      let next = step(cursor);
      inside(next) && !isEmpty(next);
      next = step(next)
    )
      cursor = next;
    return cursor;
  }
  while (isEmpty(cursor)) {
    const next = step(cursor);
    if (!inside(next)) return cursor;
    cursor = next;
  }
  return cursor;
}

function clamp(value: number, min: number, max: number) {
  return value < min ? min : value > max ? max : value;
}

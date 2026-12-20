import type { CellAddress, GridInstance } from "@gridwright-js/core";

/**
 * The few DOM handles the bindings need: the scroll container, to move it,
 * and mounted cells, to call focus() on. Nothing here is ever read to decide
 * state; that all lives in the core instance.
 */
export interface DomBridge {
  container: HTMLElement | null;
  cells: Map<string, HTMLElement>;
  /** Set when a user action moved the active cell and DOM focus should follow. */
  focusPending: boolean;
}

const bridges = new WeakMap<GridInstance, DomBridge>();

export function getBridge(grid: GridInstance): DomBridge {
  let bridge = bridges.get(grid);
  if (!bridge) {
    bridge = { container: null, cells: new Map(), focusPending: false };
    bridges.set(grid, bridge);
  }
  return bridge;
}

export const cellKey = ({ row, col }: CellAddress) => `${row}:${col}`;

import type {
  CellAddress,
  GridInstance,
  ScrollPosition,
} from "@gridwright-js/core";
import type { GridMessages } from "./messages";

/**
 * What the hooks of one grid share outside the core instance: the scroll
 * container, to move it; mounted cells, to call focus() on; and the hooks for
 * editing and announcements, when they are in use. The DOM is never read to
 * decide which cell is active; that lives in the core instance.
 */
export interface DomBridge {
  container: HTMLElement | null;
  cells: Map<string, HTMLElement>;
  /** Set when a user action moved the active cell and DOM focus should follow. */
  focusPending: boolean;
  /** Set when the active cell should be scrolled to after the next commit. */
  revealPending: boolean;
  /** Focus is somewhere inside the grid. */
  hasFocus: boolean;
  /** The cell that has DOM focus itself, rather than something inside it. */
  focusedCell: HTMLElement | null;
  /** A pointer selection is being dragged. */
  dragging: boolean;
  editor: { commit(cell: CellAddress): void; cancel(): void } | null;
  announce: ((message: (messages: GridMessages) => string) => void) | null;
}

const bridges = new WeakMap<GridInstance, DomBridge>();

export function getBridge(grid: GridInstance): DomBridge {
  let bridge = bridges.get(grid);
  if (!bridge) {
    bridge = {
      container: null,
      cells: new Map(),
      focusPending: false,
      revealPending: false,
      hasFocus: false,
      focusedCell: null,
      dragging: false,
      editor: null,
      announce: null,
    };
    bridges.set(grid, bridge);
  }
  return bridge;
}

export const cellKey = ({ row, col }: CellAddress) => `${row}:${col}`;

/** In RTL browsers report scrollLeft as zero or negative; the store counts from the start edge. */
export function readScroll(el: HTMLElement): ScrollPosition {
  return { top: el.scrollTop, left: Math.abs(el.scrollLeft) };
}

/**
 * Move the container and the store together. Always instant: a CSS
 * `scroll-behavior: smooth` would otherwise animate every key press, which
 * also ignores prefers-reduced-motion.
 */
export function scrollGrid(grid: GridInstance, { top, left }: ScrollPosition) {
  const el = getBridge(grid).container;
  if (!el) return;
  const sign = grid.options.direction === "rtl" ? -1 : 1;
  el.scrollTo({ top, left: sign * left, behavior: "instant" });
  grid.setScroll(readScroll(el));
}

import {
  contains,
  type CellAddress,
  type GridInstance,
} from "@gridwright-js/core";
import {
  useCallback,
  useMemo,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type RefCallback,
  type UIEvent,
} from "react";
import { cellKey, getBridge } from "./dom-bridge";
import { useGridState } from "./use-grid";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

type Props<E extends HTMLElement = HTMLElement> = HTMLAttributes<E> & {
  ref?: RefCallback<E>;
  "data-index"?: number;
};

export interface GridNavigation {
  /** Spread on the scroll container. It gets role="grid". */
  gridProps: Props;
  headerGroupProps: Props;
  bodyGroupProps: Props;
  /** `index` is the absolute body row; header rows are negative, like cell addresses. */
  getRowProps(index: number): Props;
  getCellProps(cell: CellAddress): Props;
  getHeaderCellProps(col: number, headerRow?: number): Props;
}

/**
 * ARIA, roving tabindex, keyboard handling and focus management. Everything
 * returned is a plain prop object: spread it, add your own styles.
 */
export function useGridNavigation(grid: GridInstance): GridNavigation {
  const state = useGridState(grid);
  const bridge = getBridge(grid);
  const { options } = grid;
  const headerRowCount = options.headerRowCount ?? 1;

  // Keep the viewport size in the store.
  useIsomorphicLayoutEffect(() => {
    const el = bridge.container;
    if (!el) return;
    const sync = () => grid.setViewport(el.clientWidth, el.clientHeight);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [grid, bridge]);

  // DOM focus follows the active cell, but only when a user action moved it.
  // The active cell is always rendered (the virtualizers force-include it), so
  // after this commit its element exists.
  useIsomorphicLayoutEffect(() => {
    if (!bridge.focusPending) return;
    bridge.focusPending = false;
    bridge.cells.get(cellKey(state.active))?.focus({ preventScroll: true });
  }, [state.active, bridge]);

  const containerRef = useCallback<RefCallback<HTMLElement>>(
    (el) => {
      bridge.container = el;
    },
    [bridge],
  );

  const onScroll = useCallback(
    (event: UIEvent<HTMLElement>) => {
      const el = event.currentTarget;
      grid.setScroll({ top: el.scrollTop, left: el.scrollLeft });
    },
    [grid],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const before = grid.getState().active;
      const action = grid.handleKey(event.nativeEvent);
      if (!action) return;
      event.preventDefault();

      const { active } = grid.getState();
      const moved = active.row !== before.row || active.col !== before.col;
      if (moved) bridge.focusPending = true;
      // Shift+arrows leave focus where it is but the growing edge should stay visible.
      const follow =
        action.type === "extend" ? action.to : moved ? active : null;
      if (!follow) return;
      const target = grid.getScrollToCell(follow);
      const el = bridge.container;
      if (target && el) {
        el.scrollTop = target.top;
        el.scrollLeft = target.left;
        grid.setScroll(target);
      }
    },
    [grid, bridge],
  );

  const registerCell = useCallback(
    (cell: CellAddress): RefCallback<HTMLElement> =>
      (el) => {
        if (!el) return;
        const key = cellKey(cell);
        bridge.cells.set(key, el);
        return () => {
          // A remount may already have registered a newer element here.
          if (bridge.cells.get(key) === el) bridge.cells.delete(key);
        };
      },
    [bridge],
  );

  return useMemo<GridNavigation>(() => {
    const isActive = (cell: CellAddress) =>
      cell.row === state.active.row && cell.col === state.active.col;

    const focusHandlers = (cell: CellAddress) => ({
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0) return;
        grid.selectFromPointer(cell, {
          shift: event.shiftKey,
          mod: event.ctrlKey || event.metaKey,
        });
        if (event.shiftKey) event.preventDefault();
      },
      // Screen readers and clicks can move focus without a key press; keep
      // the store in step so the tab stop follows.
      onFocus(event: FocusEvent<HTMLElement>) {
        if (event.target === event.currentTarget) grid.setActive(cell);
      },
    });

    return {
      gridProps: {
        ref: containerRef,
        role: "grid",
        "aria-rowcount": options.rowCount + headerRowCount,
        "aria-colcount": options.columnCount,
        "aria-multiselectable": true,
        onScroll,
        onKeyDown,
      },
      headerGroupProps: { role: "rowgroup" },
      bodyGroupProps: { role: "rowgroup" },

      getRowProps: (index) => ({
        role: "row",
        "aria-rowindex": index + headerRowCount + 1,
        "data-index": index,
      }),

      getCellProps: (cell) => ({
        ref: registerCell(cell),
        role: "gridcell",
        "aria-colindex": cell.col + 1,
        "aria-selected": contains(state.selection, cell),
        tabIndex: isActive(cell) ? 0 : -1,
        ...focusHandlers(cell),
      }),

      getHeaderCellProps: (col, headerRow = -1) => {
        const cell = { row: headerRow, col };
        return {
          ref: registerCell(cell),
          role: "columnheader",
          "aria-colindex": col + 1,
          tabIndex: isActive(cell) ? 0 : -1,
          ...focusHandlers(cell),
        };
      },
    };
  }, [
    grid,
    state,
    options.rowCount,
    options.columnCount,
    headerRowCount,
    containerRef,
    onScroll,
    onKeyDown,
    registerCell,
  ]);
}

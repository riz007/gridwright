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
import { cellKey, getBridge, readScroll, scrollGrid } from "./dom-bridge";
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

  // DOM focus follows the active cell when a user action moved it, and also
  // when a render left it behind: filtering can unmount the focused row, and
  // reordering columns can move the active cell. The active cell is always
  // rendered (the virtualizers force-include it), so its element exists by now.
  useIsomorphicLayoutEffect(() => {
    if (bridge.revealPending) {
      bridge.revealPending = false;
      const target = grid.getScrollToCell(state.active);
      if (target) scrollGrid(grid, target);
    }
    const cell = bridge.cells.get(cellKey(state.active));
    const current = document.activeElement;
    const leftBehind =
      bridge.hasFocus &&
      (current === document.body ||
        (current === bridge.focusedCell && current !== cell));
    if (!bridge.focusPending && !leftBehind) return;
    bridge.focusPending = false;
    cell?.focus({ preventScroll: true });
  });

  const containerRef = useCallback<RefCallback<HTMLElement>>(
    (el) => {
      bridge.container = el;
    },
    [bridge],
  );

  const onScroll = useCallback(
    (event: UIEvent<HTMLElement>) => {
      if (event.target === event.currentTarget)
        grid.setScroll(readScroll(event.currentTarget));
    },
    [grid],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const { active: before, editing } = grid.getState();
      // Enter while composing picks an IME candidate.
      if (event.defaultPrevented || event.nativeEvent.isComposing) return;
      if (!editing && event.target !== bridge.cells.get(cellKey(before))) {
        // A control inside the cell has focus and gets its own keys. Escape
        // hands focus back to the cell.
        if (event.key === "Escape")
          bridge.cells.get(cellKey(before))?.focus({ preventScroll: true });
        return;
      }
      const action = grid.handleKey(event.nativeEvent);
      if (!action) return;
      event.preventDefault();
      if (action.type === "edit-commit") bridge.editor?.commit(before);
      if (action.type === "edit-cancel") bridge.editor?.cancel();

      const { active } = grid.getState();
      const moved = active.row !== before.row || active.col !== before.col;
      if (moved) bridge.focusPending = true;
      // Shift+arrows leave focus where it is but the growing edge should stay visible.
      const follow =
        action.type === "extend" ? action.to : moved ? active : null;
      if (!follow) return;
      const target = grid.getScrollToCell(follow);
      if (target) scrollGrid(grid, target);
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
        const { active, editing } = grid.getState();
        if (editing) {
          // Inside the open editor: placing the caret, not selecting cells.
          if (active.row === cell.row && active.col === cell.col) return;
          bridge.editor?.commit(active);
          grid.setEditing(false);
        }
        if (event.pointerType === "mouse" && cell.row >= 0) {
          bridge.dragging = true;
          const stop = () => (bridge.dragging = false);
          window.addEventListener("pointerup", stop, { once: true });
        }
        grid.selectFromPointer(cell, {
          shift: event.shiftKey,
          mod: event.ctrlKey || event.metaKey,
        });
        if (event.shiftKey) event.preventDefault();
      },
      // Screen readers and clicks can move focus without a key press; keep
      // the store in step so the tab stop follows.
      onFocus(event: FocusEvent<HTMLElement>) {
        const onCell = event.target === event.currentTarget;
        bridge.hasFocus = true;
        bridge.focusedCell = onCell ? event.currentTarget : null;
        if (onCell) grid.setActive(cell);
      },
      onBlur() {
        bridge.hasFocus = false;
        bridge.focusedCell = null;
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
        ...(options.isCellEditable && {
          "aria-readonly": !options.isCellEditable(cell),
          onDoubleClick: () => grid.setEditing(true),
        }),
        tabIndex: isActive(cell) ? 0 : -1,
        ...focusHandlers(cell),
        onPointerEnter() {
          if (bridge.dragging) grid.selectFromPointer(cell, { shift: true });
        },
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
    bridge,
    state,
    options.isCellEditable,
    options.rowCount,
    options.columnCount,
    headerRowCount,
    containerRef,
    onScroll,
    onKeyDown,
    registerCell,
  ]);
}

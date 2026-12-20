import type { GeometryEngine, IndexRange, ScrollScale } from "../geometry";
import {
  createFixedGeometry,
  createScrollScale,
  createVariableGeometry,
} from "../geometry";
import { resolve, type KeyInput, type NavigationAction } from "../navigation";
import {
  addRange,
  emptySelection,
  extendTo,
  selectAll,
  selectCell,
  selectColumns,
  selectRows,
  toRect,
  type Selection,
} from "../selection";
import type { CellAddress } from "../types";

export interface GridOptions {
  rowCount: number;
  columnCount: number;
  /** Row height in px. With `measureRows` this is only the starting estimate. */
  rowHeight: number;
  /** Set when rows can differ in height and will be measured after render. */
  measureRows?: boolean;
  columnWidth: number | ((col: number) => number);
  /** Height of the sticky header block inside the scroll container. Default 0. */
  headerHeight?: number;
  headerRowCount?: number;
  overscanRows?: number;
  overscanColumns?: number;
  /** Viewport assumed before anything is measured, e.g. during SSR. */
  initialViewport?: { width: number; height: number };
  /** Lets Ctrl+arrow find the edges of filled regions. */
  isCellEmpty?: (cell: CellAddress) => boolean;
  maxScrollSize?: number;
}

export interface VirtualItem {
  index: number;
  /** Offset in px from the start of the body, ready to use in a transform. */
  start: number;
  size: number;
}

export interface GridState {
  /** The cell that owns the roving tab stop. */
  active: CellAddress;
  selection: Selection;
  editing: boolean;
}

export interface ScrollPosition {
  top: number;
  left: number;
}

export interface GridInstance {
  readonly options: Readonly<GridOptions>;
  setOptions(options: GridOptions): void;
  subscribe(listener: () => void): () => void;

  getState(): GridState;
  getVirtualRows(): readonly VirtualItem[];
  getVirtualColumns(): readonly VirtualItem[];
  /** Size of the scrollable content in px, header included. */
  getContentSize(): { width: number; height: number };

  setViewport(width: number, height: number): void;
  setScroll(position: ScrollPosition): void;
  /**
   * Record a row's rendered height. Returns how far the scroll container must
   * be moved, in physical px, to keep the visible rows where they were.
   */
  measureRow(index: number, height: number): number;
  /** The scroll position that brings `cell` fully into view, or null if it already is. */
  getScrollToCell(cell: CellAddress): ScrollPosition | null;

  setActive(cell: CellAddress): void;
  /** Pointer selection: plain, Shift (extend) or Ctrl/Cmd (add a range). */
  selectFromPointer(
    cell: CellAddress,
    modifiers: { shift?: boolean; mod?: boolean },
  ): void;
  setSelection(selection: Selection): void;
  setEditing(editing: boolean): void;
  /** Resolve and apply a key press. Returns the action so callers can preventDefault and react. */
  handleKey(input: KeyInput): NavigationAction | null;
}

const DEFAULT_VIEWPORT = { width: 1024, height: 600 };

export function createGrid(initialOptions: GridOptions): GridInstance {
  let options = initialOptions;
  let rows = createRowGeometry(options);
  let columns = createColumnGeometry(options);
  let columnWidthSource = options.columnWidth;

  let viewport = options.initialViewport ?? DEFAULT_VIEWPORT;
  let scroll: ScrollPosition = { top: 0, left: 0 };
  let rowScale = makeRowScale();
  let geometryVersion = 0;

  let state: GridState = {
    active: { row: 0, col: 0 },
    selection: emptySelection,
    editing: false,
  };

  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };

  function makeRowScale(): ScrollScale {
    return createScrollScale(
      rows.getTotalSize(),
      bodyHeight(),
      options.maxScrollSize,
    );
  }

  function bodyHeight() {
    return Math.max(0, viewport.height - (options.headerHeight ?? 0));
  }

  function visibleRows(overscan: number): IndexRange {
    return rows.getRange(
      rowScale.toVirtual(scroll.top),
      bodyHeight(),
      overscan,
    );
  }

  function visibleColumns(overscan: number): IndexRange {
    return columns.getRange(scroll.left, viewport.width, overscan);
  }

  // Snapshots are cached so useSyncExternalStore only re-renders when the
  // rendered window actually changes, not on every scroll event.
  let rowCache: { key: string; items: VirtualItem[] } = { key: "", items: [] };
  let columnCache: { key: string; items: VirtualItem[] } = {
    key: "",
    items: [],
  };

  function getVirtualRows() {
    const range = visibleRows(options.overscanRows ?? 4);
    const forced = state.active.row;
    // Under scaled scrolling render offsets depend on the exact scroll
    // position, so the cache can't outlive it.
    const scrollKey =
      rowScale.factor === 1 ? 0 : `${rowScale.factor}@${scroll.top}`;
    const key = `${range.start}:${range.end}:${forced}:${geometryVersion}:${scrollKey}`;
    if (key !== rowCache.key) {
      const indices = withForced(range, forced, rows.count);
      const maxStart = Math.max(0, rowScale.scrollSize);
      rowCache = {
        key,
        items: indices.map((index) => {
          const size = rows.getSize(index);
          const start = rowScale.getRenderOffset(
            rows.getOffsetForIndex(index),
            scroll.top,
          );
          // A focus-pinned row far from the viewport must not stretch the
          // scroll area when offsets are scaled.
          return {
            index,
            size,
            start: Math.min(Math.max(0, start), Math.max(0, maxStart - size)),
          };
        }),
      };
    }
    return rowCache.items;
  }

  function getVirtualColumns() {
    const range = visibleColumns(options.overscanColumns ?? 2);
    const forced = state.active.col;
    const key = `${range.start}:${range.end}:${forced}:${geometryVersion}`;
    if (key !== columnCache.key) {
      columnCache = {
        key,
        items: withForced(range, forced, columns.count).map((index) => ({
          index,
          start: columns.getOffsetForIndex(index),
          size: columns.getSize(index),
        })),
      };
    }
    return columnCache.items;
  }

  function setState(next: Partial<GridState>) {
    state = { ...state, ...next };
    emit();
  }

  function extent(): CellAddress {
    return state.selection.at(-1)?.focus ?? state.active;
  }

  function pageSize() {
    const range = visibleRows(0);
    return Math.max(1, range.end - range.start - 1);
  }

  function apply(action: NavigationAction) {
    const { rowCount, columnCount } = options;
    switch (action.type) {
      case "move":
      case "edit-commit":
        setState({
          active: action.to,
          selection:
            action.to.row >= 0 ? selectCell(action.to) : emptySelection,
          editing: false,
        });
        return;
      case "extend":
        setState({
          selection:
            state.selection.length > 0
              ? extendTo(state.selection, action.to)
              : [{ anchor: state.active, focus: action.to }],
        });
        return;
      case "select-all":
        setState({ selection: selectAll(rowCount, columnCount) });
        return;
      case "select-row": {
        const current = state.selection.at(-1);
        const rect = current
          ? toRect(current)
          : { top: state.active.row, bottom: state.active.row };
        setState({ selection: selectRows(rect.top, rect.bottom, columnCount) });
        return;
      }
      case "select-column": {
        const current = state.selection.at(-1);
        const rect = current
          ? toRect(current)
          : { left: state.active.col, right: state.active.col };
        setState({ selection: selectColumns(rect.left, rect.right, rowCount) });
        return;
      }
      case "edit-start":
        setState({ editing: true });
        return;
      case "edit-cancel":
        setState({ editing: false });
        return;
    }
  }

  return {
    get options() {
      return options;
    },

    setOptions(next) {
      const previous = options;
      options = next;
      if (
        next.measureRows !== previous.measureRows ||
        (!next.measureRows && next.rowHeight !== previous.rowHeight)
      ) {
        rows = createRowGeometry(next);
        geometryVersion++;
      } else if (next.rowCount !== rows.count) {
        rows.setCount(next.rowCount);
        geometryVersion++;
      }
      // Column widths are usually an inline function, so compare the source
      // identity rather than the count alone.
      if (
        next.columnWidth !== columnWidthSource ||
        next.columnCount !== columns.count
      ) {
        columns = createColumnGeometry(next);
        columnWidthSource = next.columnWidth;
        geometryVersion++;
      }
      rowScale = makeRowScale();
      state = { ...state, active: clampCell(state.active, next) };
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getState: () => state,
    getVirtualRows,
    getVirtualColumns,
    getContentSize: () => ({
      width: columns.getTotalSize(),
      height: rowScale.scrollSize + (options.headerHeight ?? 0),
    }),

    setViewport(width, height) {
      if (width === viewport.width && height === viewport.height) return;
      viewport = { width, height };
      rowScale = makeRowScale();
      emit();
    },

    setScroll(position) {
      if (position.top === scroll.top && position.left === scroll.left) return;
      scroll = position;
      emit();
    },

    measureRow(index, height) {
      if (!options.measureRows || index < 0 || index >= rows.count) return 0;
      if (rows.getSize(index) === height) return 0;
      const { scrollCompensation } = rows.setMeasuredSize(
        index,
        height,
        rowScale.toVirtual(scroll.top),
      );
      geometryVersion++;
      rowScale = makeRowScale();
      emit();
      return scrollCompensation === 0
        ? 0
        : rowScale.toPhysical(scrollCompensation);
    },

    getScrollToCell(cell) {
      let top = scroll.top;
      let left = scroll.left;
      if (cell.row >= 0 && cell.row < rows.count) {
        const start = rows.getOffsetForIndex(cell.row);
        const end = start + rows.getSize(cell.row);
        const viewTop = rowScale.toVirtual(scroll.top);
        if (start < viewTop) top = rowScale.toPhysical(start);
        else if (end > viewTop + bodyHeight())
          top = rowScale.toPhysical(end - bodyHeight());
      }
      if (cell.col >= 0 && cell.col < columns.count) {
        const start = columns.getOffsetForIndex(cell.col);
        const end = start + columns.getSize(cell.col);
        if (start < scroll.left) left = start;
        else if (end > scroll.left + viewport.width)
          left = end - viewport.width;
      }
      return top === scroll.top && left === scroll.left ? null : { top, left };
    },

    setActive(cell) {
      const next = clampCell(cell, options);
      if (next.row === state.active.row && next.col === state.active.col)
        return;
      setState({ active: next });
    },

    selectFromPointer(cell, { shift, mod }) {
      if (cell.row < 0) {
        setState({ active: cell });
      } else if (shift) {
        apply({ type: "extend", to: cell });
      } else if (mod) {
        setState({ active: cell, selection: addRange(state.selection, cell) });
      } else {
        apply({ type: "move", to: cell });
      }
    },

    setSelection(selection) {
      setState({ selection });
    },

    setEditing(editing) {
      if (editing !== state.editing) setState({ editing });
    },

    handleKey(input) {
      const action = resolve(
        { active: state.active, extent: extent(), editing: state.editing },
        input,
        {
          rowCount: options.rowCount,
          colCount: options.columnCount,
          headerRowCount: options.headerRowCount ?? 1,
          pageSize: pageSize(),
        },
        options.isCellEmpty ? { isEmpty: options.isCellEmpty } : {},
      );
      if (action) apply(action);
      return action;
    },
  };
}

function createRowGeometry(options: GridOptions): GeometryEngine {
  return options.measureRows
    ? createVariableGeometry(options.rowCount, options.rowHeight)
    : createFixedGeometry(options.rowCount, options.rowHeight);
}

function createColumnGeometry({
  columnCount,
  columnWidth,
}: GridOptions): GeometryEngine {
  return typeof columnWidth === "number"
    ? createFixedGeometry(columnCount, columnWidth)
    : createVariableGeometry(columnCount, columnWidth);
}

/** The window plus one extra index, kept sorted, when focus sits outside it. */
function withForced(
  { start, end }: IndexRange,
  forced: number,
  count: number,
): number[] {
  const indices: number[] = [];
  if (forced >= 0 && forced < count && forced < start) indices.push(forced);
  for (let i = start; i < end; i++) indices.push(i);
  if (forced >= end && forced < count) indices.push(forced);
  return indices;
}

function clampCell(cell: CellAddress, options: GridOptions): CellAddress {
  const minRow = -(options.headerRowCount ?? 1);
  return {
    row: Math.min(
      Math.max(cell.row, minRow),
      Math.max(minRow, options.rowCount - 1),
    ),
    col: Math.min(Math.max(cell.col, 0), Math.max(0, options.columnCount - 1)),
  };
}

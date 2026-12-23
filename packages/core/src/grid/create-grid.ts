import type { ColumnPin } from "../columns";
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
import type { RowOrder } from "../rows";
import type { CellAddress, ColumnId } from "../types";

export interface GridOptions {
  rowCount: number;
  columnCount: number;
  /** Row height in px. With `measureRows` this is only the starting estimate. */
  rowHeight: number;
  /** Set when rows can differ in height and will be measured after render. */
  measureRows?: boolean;
  columnWidth: number | ((col: number) => number);
  /**
   * Column ids by grid index. With them the active cell follows its column
   * when columns are reordered, hidden or pinned.
   */
  columnIds?: readonly ColumnId[];
  /** Columns at the start / end that stay put during horizontal scrolling. */
  pinnedStart?: number;
  pinnedEnd?: number;
  /**
   * Result of `createRowOrder` when rows are sorted or filtered. `rowCount` is
   * then its length. Measured heights follow their rows through a new order.
   */
  rowOrder?: RowOrder | null;
  /** Swaps the left and right arrow keys. Scroll offsets are always from the start edge. */
  direction?: "ltr" | "rtl";
  /** Height of the sticky header block inside the scroll container. Default 0. */
  headerHeight?: number;
  headerRowCount?: number;
  overscanRows?: number;
  overscanColumns?: number;
  /** Viewport assumed before anything is measured, e.g. during SSR. */
  initialViewport?: { width: number; height: number };
  /** Lets Ctrl+arrow find the edges of filled regions. */
  isCellEmpty?: (cell: CellAddress) => boolean;
  /** Which cells Enter, F2 and double-click can edit. None by default. */
  isCellEditable?: (cell: CellAddress) => boolean;
  maxScrollSize?: number;
}

export interface VirtualItem {
  index: number;
  /** Offset in px from the start of the body, ready to use in a transform. */
  start: number;
  size: number;
}

export interface VirtualColumn extends VirtualItem {
  /** Empty px between the previous rendered column and this one. */
  gapBefore: number;
  /** Empty px between this column and the pinned end columns. Usually 0. */
  gapAfter: number;
  pin: ColumnPin | null;
  /** For a pinned column, its sticky distance from the edge it is pinned to. */
  inset: number;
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
  getVirtualColumns(): readonly VirtualColumn[];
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
  /** Starting an edit does nothing when the active cell isn't editable. */
  setEditing(editing: boolean): void;
  /** Resolve and apply a key press. Returns the action so callers can preventDefault and react. */
  handleKey(input: KeyInput): NavigationAction | null;
}

const DEFAULT_VIEWPORT = { width: 1024, height: 600 };

export function createGrid(initialOptions: GridOptions): GridInstance {
  let options = initialOptions;
  // Measured heights by data row, filled in when the row order changes.
  const heights = new Map<number, number>();
  let rows = createRowGeometry(options, heights);
  let columns = createColumnGeometry(options);
  let columnWidthSource = options.columnWidth;

  let viewport = options.initialViewport ?? DEFAULT_VIEWPORT;
  let scroll: ScrollPosition = { top: 0, left: 0 };
  let rowScale = makeRowScale();
  let rowVersion = 0;
  let columnVersion = 0;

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

  /** Indices of the first unpinned column and the first one pinned to the end. */
  function unpinned(): IndexRange {
    const { count } = columns;
    const start = Math.min(options.pinnedStart ?? 0, count);
    return { start, end: Math.max(start, count - (options.pinnedEnd ?? 0)) };
  }

  /** The strip between the pinned columns, in content px. */
  function unpinnedViewport() {
    const { start, end } = unpinned();
    const startWidth = columns.getOffsetForIndex(start);
    const endWidth = columns.getTotalSize() - columns.getOffsetForIndex(end);
    return {
      from: scroll.left + startWidth,
      size: Math.max(1, viewport.width - startWidth - endWidth),
      startWidth,
    };
  }

  function visibleColumns(overscan: number): IndexRange {
    const { start, end } = unpinned();
    if (start === end) return { start, end };
    const { from, size } = unpinnedViewport();
    const range = columns.getRange(from, size, overscan);
    return {
      start: Math.min(Math.max(range.start, start), end - 1),
      end: Math.max(Math.min(range.end, end), start + 1),
    };
  }

  // Snapshots are cached so useSyncExternalStore only re-renders when the
  // rendered window actually changes, not on every scroll event.
  let rowCache: { key: string; items: VirtualItem[] } = { key: "", items: [] };
  let columnCache: { key: string; items: VirtualColumn[] } = {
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
    const key = `${range.start}:${range.end}:${forced}:${rowVersion}:${scrollKey}`;
    if (key !== rowCache.key) {
      const indices = withForced(range, forced, 0, rows.count);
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
    const key = `${range.start}:${range.end}:${forced}:${columnVersion}`;
    if (key !== columnCache.key)
      columnCache = { key, items: layOutColumns(range, forced) };
    return columnCache.items;
  }

  function layOutColumns(range: IndexRange, forced: number): VirtualColumn[] {
    const { start: firstUnpinned, end: firstPinnedEnd } = unpinned();
    const total = columns.getTotalSize();
    const middle = withForced(range, forced, firstUnpinned, firstPinnedEnd);
    const indices = [
      ...sequence(0, firstUnpinned),
      ...middle,
      ...sequence(firstPinnedEnd, columns.count),
    ];
    let previousEnd = 0;
    return indices.map((index) => {
      const start = columns.getOffsetForIndex(index);
      const size = columns.getSize(index);
      const pin =
        index < firstUnpinned
          ? "start"
          : index >= firstPinnedEnd
            ? "end"
            : null;
      const item: VirtualColumn = {
        index,
        start,
        size,
        pin,
        inset: pin === "end" ? total - start - size : pin ? start : 0,
        // A sticky element can't travel across its own margin, so the space
        // before the end-pinned columns belongs to the column in front of it.
        gapBefore: pin === "end" ? 0 : start - previousEnd,
        gapAfter:
          index === middle.at(-1) && firstPinnedEnd < columns.count
            ? columns.getOffsetForIndex(firstPinnedEnd) - start - size
            : 0,
      };
      previousEnd = start + size;
      return item;
    });
  }

  function setState(next: Partial<GridState>) {
    state = { ...state, ...next };
    emit();
  }

  function canEdit(cell: CellAddress) {
    return cell.row >= 0 && Boolean(options.isCellEditable?.(cell));
  }

  function saveHeights({ rowOrder, rowHeight }: GridOptions) {
    for (let index = 0; index < rows.count; index++) {
      const height = rows.getSize(index);
      const row = rowOrder ? rowOrder[index]! : index;
      if (height !== rowHeight) heights.set(row, height);
      else heights.delete(row);
    }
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
      const reordered = (next.rowOrder ?? null) !== (previous.rowOrder ?? null);
      if (reordered && previous.measureRows) saveHeights(previous);
      if (
        next.measureRows !== previous.measureRows ||
        (reordered && next.measureRows) ||
        (!next.measureRows && next.rowHeight !== previous.rowHeight)
      ) {
        rows = createRowGeometry(next, heights);
        rowVersion++;
      } else if (next.rowCount !== rows.count) {
        rows.setCount(next.rowCount);
        rowVersion++;
      }
      // Column widths are usually an inline function, so compare the source
      // identity rather than the count alone.
      if (
        next.columnWidth !== columnWidthSource ||
        next.columnCount !== columns.count ||
        next.pinnedStart !== previous.pinnedStart ||
        next.pinnedEnd !== previous.pinnedEnd
      ) {
        columns = createColumnGeometry(next);
        columnWidthSource = next.columnWidth;
        columnVersion++;
      }
      rowScale = makeRowScale();

      const rearranged = !sameIds(previous.columnIds, next.columnIds);
      const active = clampCell(
        rearranged ? followColumn(state.active, previous, next) : state.active,
        next,
      );
      const moved =
        active.row !== state.active.row || active.col !== state.active.col;
      // Ranges are positions. They go stale when the positions hold other
      // cells, or none.
      const stale =
        reordered ||
        rearranged ||
        state.selection
          .map(toRect)
          .some(
            ({ bottom, right }) =>
              bottom >= next.rowCount || right >= next.columnCount,
          );
      if (moved || stale) {
        state = {
          active,
          selection: stale ? emptySelection : state.selection,
          editing: false,
        };
      }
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
      rowVersion++;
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
      const middle = unpinned();
      if (cell.col >= middle.start && cell.col < middle.end) {
        const { from, size, startWidth } = unpinnedViewport();
        const start = columns.getOffsetForIndex(cell.col);
        const end = start + columns.getSize(cell.col);
        if (start < from) left = start - startWidth;
        else if (end > from + size) left = end - size - startWidth;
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
      if (editing === state.editing) return;
      if (!editing || canEdit(state.active)) setState({ editing });
    },

    handleKey(input) {
      const action = resolve(
        { active: state.active, extent: extent(), editing: state.editing },
        options.direction === "rtl" ? mirrorArrows(input) : input,
        {
          rowCount: options.rowCount,
          colCount: options.columnCount,
          headerRowCount: options.headerRowCount ?? 1,
          pageSize: pageSize(),
        },
        options.isCellEmpty ? { isEmpty: options.isCellEmpty } : {},
      );
      if (!action) return null;
      if (action.type === "edit-start" && !canEdit(state.active)) return null;
      apply(action);
      return action;
    },
  };
}

function createRowGeometry(
  { measureRows, rowCount, rowHeight, rowOrder }: GridOptions,
  heights: ReadonlyMap<number, number>,
): GeometryEngine {
  if (!measureRows) return createFixedGeometry(rowCount, rowHeight);
  return createVariableGeometry(
    rowCount,
    (index) => heights.get(rowOrder ? rowOrder[index]! : index) ?? rowHeight,
  );
}

function createColumnGeometry({
  columnCount,
  columnWidth,
}: GridOptions): GeometryEngine {
  return typeof columnWidth === "number"
    ? createFixedGeometry(columnCount, columnWidth)
    : createVariableGeometry(columnCount, columnWidth);
}

/** The window plus one extra index from [min, max), kept sorted, when focus sits outside it. */
function withForced(
  { start, end }: IndexRange,
  forced: number,
  min: number,
  max: number,
): number[] {
  const indices = sequence(start, end);
  if (forced >= min && forced < start) indices.unshift(forced);
  if (forced >= end && forced < max) indices.push(forced);
  return indices;
}

function sequence(start: number, end: number): number[] {
  const indices: number[] = [];
  for (let i = start; i < end; i++) indices.push(i);
  return indices;
}

function sameIds(
  a: readonly ColumnId[] = [],
  b: readonly ColumnId[] = [],
): boolean {
  return a === b || (a.length === b.length && a.every((id, i) => id === b[i]));
}

function followColumn(
  cell: CellAddress,
  previous: GridOptions,
  next: GridOptions,
): CellAddress {
  const id = previous.columnIds?.[cell.col];
  const col = id === undefined ? -1 : (next.columnIds?.indexOf(id) ?? -1);
  return col === -1 ? cell : { row: cell.row, col };
}

function mirrorArrows(input: KeyInput): KeyInput {
  if (input.key !== "ArrowLeft" && input.key !== "ArrowRight") return input;
  // Copied field by field: a KeyboardEvent's properties are getters on its
  // prototype, which spreading would lose.
  const { shiftKey, ctrlKey, metaKey, altKey } = input;
  return {
    key: input.key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft",
    shiftKey: Boolean(shiftKey),
    ctrlKey: Boolean(ctrlKey),
    metaKey: Boolean(metaKey),
    altKey: Boolean(altKey),
  };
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

# @gridwright-js/core

```bash
npm install @gridwright-js/core
```

The engine behind the React hooks. It has no dependencies and never touches
the DOM. Use it to write bindings for another framework, or use a piece of it
on its own.

## createGrid

```ts
function createGrid(options: GridOptions): GridInstance;
```

Takes the same options as [`useGrid`](./react#usegrid). The instance is a
small store:

```ts
interface GridInstance {
  readonly options: Readonly<GridOptions>;
  setOptions(options: GridOptions): void; // never notifies subscribers
  subscribe(listener: () => void): () => void;

  getState(): GridState;
  getVirtualRows(): readonly VirtualItem[];
  getVirtualColumns(): readonly VirtualColumn[];
  getContentSize(): { width: number; height: number }; // header included

  setViewport(width: number, height: number): void;
  setScroll(position: { top: number; left: number }): void;
  /** Returns how far to move the scroll container to keep content still. */
  measureRow(index: number, height: number): number;
  /** The scroll position that brings the cell into view, or null if it is. */
  getScrollToCell(cell: CellAddress): { top: number; left: number } | null;

  setActive(cell: CellAddress): void;
  selectFromPointer(
    cell: CellAddress,
    modifiers: { shift?: boolean; mod?: boolean },
  ): void;
  setSelection(selection: Selection): void;
  setEditing(editing: boolean): void;
  /** Resolves a key press, applies it, and returns what it did (or null). */
  handleKey(input: KeyInput): NavigationAction | null;
}
```

`getVirtualRows` and `getVirtualColumns` return the same array until the
rendered window changes, so they can be used directly as
`useSyncExternalStore` snapshots. Both always include the active cell's row
and column.

A binding's job is to call `setViewport` and `setScroll` from the DOM, pass
key presses to `handleKey`, move DOM focus when the active cell changes, and
apply the scroll returned by `measureRow` and `getScrollToCell`.

## Geometry

```ts
function createFixedGeometry(count: number, itemSize: number): GeometryEngine;
function createVariableGeometry(
  count: number,
  estimate: number | ((index: number) => number),
): GeometryEngine;
```

Both implement the same interface. The variable engine keeps sizes in a
Fenwick tree (`FenwickTree` is exported too), so offset lookups and updates
are O(log n).

```ts
interface GeometryEngine {
  readonly count: number;
  getTotalSize(): number;
  /** `end` is exclusive. */
  getRange(
    scrollOffset: number,
    viewportSize: number,
    overscan: number,
  ): { start: number; end: number };
  getOffsetForIndex(index: number): number;
  getIndexForOffset(offset: number): number;
  getSize(index: number): number;
  /** Add `scrollCompensation` to the scroll position in the same frame. */
  setMeasuredSize(
    index: number,
    size: number,
    scrollOffset: number,
  ): { scrollCompensation: number };
  setCount(count: number): void;
}
```

### Scaled scrolling

Browsers cap how tall an element can be (Chrome at about 33 million px,
others lower). A million 32px rows is 32 million px. Above `MAX_SCROLL_SIZE`
(15,000,000 px), `createScrollScale` maps between the browser's scroll
position and the virtual offset in the content, so the scrollbar covers the
whole grid.

```ts
function createScrollScale(
  totalSize: number,
  viewportSize: number,
  maxSize?: number,
): ScrollScale;
```

## Navigation

```ts
function resolve(
  state: { active: CellAddress; extent: CellAddress; editing: boolean },
  input: {
    key: string;
    shiftKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
  },
  bounds: {
    rowCount: number;
    colCount: number;
    headerRowCount?: number;
    pageSize: number;
  },
  options?: { isEmpty?: (cell: CellAddress) => boolean },
): NavigationAction | null;

type NavigationAction =
  | { type: "move"; to: CellAddress }
  | { type: "extend"; to: CellAddress }
  | { type: "select-all" | "select-row" | "select-column" }
  | { type: "edit-start" | "edit-cancel" }
  | { type: "edit-commit"; to: CellAddress };
```

A pure function from a key press to an action, covering the whole
[keyboard map](/guide/keyboard). It returns `null` for keys the grid doesn't
handle, including anything with Alt and the clipboard shortcuts.

## Columns

```ts
layoutColumns(columns): { visible; layout }     // hidden dropped, pinned at their edges
resizeColumn(columns, id, width): columns       // within minWidth and maxWidth
moveColumn(columns, id, toIndex): columns       // within the column's pin group
pinColumn(columns, id, "start" | "end" | undefined): columns
setColumnHidden(columns, id, hidden): columns
```

Pure functions over an array of `ColumnDef`. They return the same array when
nothing changed. `layout` spreads into the grid options.

## Row order

```ts
createRowOrder({ rowCount, sort, getSortValue, filter }): Int32Array | null
toggleSort(sort, column, additive?): readonly SortKey[]
```

`createRowOrder` returns the data row for each position, or `null` when nothing
is sorted or filtered. Pass it as `rowOrder`, with its length as `rowCount`.
The rules are in
[Sorting and filtering](/guide/sorting-and-filtering#how-values-compare).

## Selection

```ts
type Selection = readonly CellRange[];

selectCell(cell): Selection
addRange(selection, cell): Selection          // Ctrl+click
extendTo(selection, cell): Selection          // Shift+click, Shift+arrow
selectRows(fromRow, toRow, colCount): Selection
selectColumns(fromCol, toCol, rowCount): Selection
selectAll(rowCount, colCount): Selection
contains(selection, cell): boolean
isRowSelected(selection, row, colCount): boolean
countCells(selection): number                 // overlaps counted once
toRect(range): { top, left, bottom, right }
```

All of them return new arrays and never list individual cells.

## Clipboard

```ts
serializeTsv(rows: string[][]): string        // CRLF between rows, Excel-style quoting
parseTsv(text: string): string[][]            // quoted tabs and newlines stay in one cell
serializeHtml(rows: string[][]): string       // a <table>, escaped
copySelection(selection, getValue): { text; html; rect; truncated } | null
resolvePaste(rows, targetRect, { rowCount, colCount }): CellChange[]
```

`parseTsv(serializeTsv(rows))` returns `rows` for any input; the test suite
checks that against 1,000 random tables. The rules `resolvePaste` follows are
in [Selection and clipboard](/guide/selection-and-clipboard#where-a-paste-lands).

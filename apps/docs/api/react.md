# @gridwright-js/react

```bash
npm install @gridwright-js/react
```

Every hook takes the instance returned by `useGrid`. State lives in that
instance and reaches React through `useSyncExternalStore`, so components only
re-render when what they read has changed.

## useGrid

```ts
function useGrid(options: GridOptions): GridInstance;
```

Creates the grid once and returns the same instance on every render. Options
are applied on every render, so a new `rowCount` takes effect in the same
render that shows the new data.

| Option                                  | Type                                |                                                                                                                   |
| --------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `rowCount`                              | `number`                            | Body rows, not counting the header.                                                                               |
| `columnCount`                           | `number`                            |                                                                                                                   |
| `rowHeight`                             | `number`                            | Row height in px. With `measureRows`, the estimate for rows not yet rendered.                                     |
| `columnWidth`                           | `number \| (col: number) => number` | Width in px. Keep a function stable with `useCallback`, or the column layout is rebuilt on every render.          |
| `isCellEditable`                        | `(cell: CellAddress) => boolean`    | Cells that can be [edited](/guide/editing). None by default.                                                      |
| `direction`                             | `"ltr" \| "rtl"`                    | Swaps the left and right arrow keys. Default `"ltr"`.                                                             |
| `columnIds`, `pinnedStart`, `pinnedEnd` |                                     | Set by [`useColumnModel`](#usecolumnmodel). `columnIds` lets the active cell follow its column when columns move. |
| `rowOrder`                              | `Int32Array \| null`                | Set by [`useRowOrder`](#useroworder).                                                                             |
| `measureRows`                           | `boolean`                           | Rows are measured after rendering. See [Rows of different heights](/guide/variable-row-heights).                  |
| `headerHeight`                          | `number`                            | Height of the sticky header inside the scroll container. Default `0`.                                             |
| `headerRowCount`                        | `number`                            | Header rows, addressed as rows `-headerRowCount` to `-1`. Default `1`.                                            |
| `overscanRows`                          | `number`                            | Rows rendered beyond each edge of the viewport. Default `4`.                                                      |
| `overscanColumns`                       | `number`                            | Default `2`.                                                                                                      |
| `initialViewport`                       | `{ width, height }`                 | Viewport assumed before the real one is measured, including on the server. Default `1024 × 600`.                  |
| `isCellEmpty`                           | `(cell: CellAddress) => boolean`    | Enables Excel-style <kbd>Ctrl</kbd>+arrow. See [Keyboard](/guide/keyboard#ctrl-arrow-in-detail).                  |
| `maxScrollSize`                         | `number`                            | Largest scroll height the grid will create, in px. Above it, scrolling is scaled. Default 15,000,000.             |

## useRowVirtualizer

```ts
function useRowVirtualizer(grid: GridInstance): readonly VirtualItem[];

interface VirtualItem {
  index: number; // absolute row index
  start: number; // offset from the top of the body, in px
  size: number; // height in px
}
```

The rows to render: the visible rows, the overscan, and the active row
wherever it is. Ordered by index. The array is the same object until the
set of rows or their positions change.

## useColumnVirtualizer

```ts
function useColumnVirtualizer(grid: GridInstance): readonly VirtualColumn[];

interface VirtualColumn extends VirtualItem {
  gapBefore: number; // empty px since the previous rendered column
  gapAfter: number; // empty px before the end-pinned columns, usually 0
  pin: "start" | "end" | null;
  inset: number; // sticky distance from the pinned edge
}
```

The same for columns, with `start` measured from the start edge. Pinned
columns are always included. Put `gapBefore` and `gapAfter` on the cells as
margins: see [Columns](/guide/columns#pinned-columns).

## useGridNavigation

```ts
function useGridNavigation(grid: GridInstance): GridNavigation;
```

Returns prop getters. Spread each onto the matching element and add your own
`className` and `style`; none of them set `style`.

| Getter                                | Spread on                         | Provides                                                                                                               |
| ------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `gridProps`                           | The scroll container              | `role="grid"`, `aria-rowcount`, `aria-colcount`, `aria-multiselectable`, a `ref`, and the scroll and keyboard handlers |
| `headerGroupProps`                    | The header wrapper                | `role="rowgroup"`                                                                                                      |
| `bodyGroupProps`                      | The body wrapper                  | `role="rowgroup"`                                                                                                      |
| `getRowProps(index)`                  | Each row; `-1` for the header row | `role="row"`, `aria-rowindex`, `data-index`                                                                            |
| `getCellProps({ row, col })`          | Each body cell                    | `role="gridcell"`, `aria-colindex`, `aria-selected`, `tabIndex`, a `ref`, and pointer and focus handlers               |
| `getHeaderCellProps(col, headerRow?)` | Each header cell                  | `role="columnheader"`, `aria-colindex`, `tabIndex`, a `ref`, and handlers                                              |

`gridProps` and the cell getters include a `ref`. If you need your own ref on
the same element, call theirs from yours.

## useColumnModel

```ts
function useColumnModel<C extends ColumnDef>(
  initial: readonly C[] | (() => readonly C[]),
): ColumnModel<C>;

interface ColumnDef {
  id: string;
  width: number;
  minWidth?: number; // default 40
  maxWidth?: number;
  pin?: "start" | "end";
  hidden?: boolean;
}

interface ColumnModel<C> {
  all: readonly C[]; // save this to restore a layout
  visible: readonly C[]; // visible[col] is the column at grid index col
  layout: ColumnLayout; // spread into useGrid
  setColumns: Dispatch<SetStateAction<readonly C[]>>;
  resize(id: string, width: number): void;
  move(id: string, toIndex: number): void;
  pin(id: string, pin: "start" | "end" | undefined): void;
  setHidden(id: string, hidden: boolean): void;
}
```

Column state. See [Columns](/guide/columns).

## useRowOrder

```ts
function useRowOrder(options: {
  rowCount: number;
  sort?: readonly SortKey[]; // { column, direction: "asc" | "desc" }
  getSortValue?: (row: number, column: string) => SortValue;
  filter?: (row: number) => boolean;
}): {
  layout: { rowCount: number; rowOrder: Int32Array | null }; // spread into useGrid
  toDataRow(row: number): number;
};
```

See [Sorting and filtering](/guide/sorting-and-filtering).

## useHeaderControls

```ts
function useHeaderControls<C extends ColumnDef>(
  grid: GridInstance,
  options: {
    columns: ColumnModel<C>;
    getColumnLabel(column: C): string; // used in announcements
    sort?: readonly SortKey[];
    onSortChange?(sort: readonly SortKey[]): void;
    reorderable?: boolean; // default true
  },
): {
  getHeaderProps(col: number): HTMLAttributes<HTMLElement>;
  getResizeHandleProps(col: number): HTMLAttributes<HTMLElement>;
};
```

Sorting, resizing and reordering from the headers, by mouse and keyboard.
Spread `getHeaderProps(col)` after `getHeaderCellProps(col)`.

## useCellEditing

```ts
function useCellEditing(
  grid: GridInstance,
  options: {
    getCellValue(row: number, col: number): string;
    onEdit(change: CellChange): void;
  },
): {
  editing: CellAddress | null;
  isEditing(cell: CellAddress): boolean;
  editorProps: { ref; defaultValue: string; onBlur(): void };
  commit(value: string): void;
  cancel(): void;
};
```

See [Editing](/guide/editing).

## useAnnouncements

```ts
function useAnnouncements(
  grid: GridInstance,
  options?: { messages?: Partial<GridMessages> },
): {
  regionProps: HTMLAttributes<HTMLElement>;
  announce(message: string): void;
};
```

See [Announcements](/guide/announcements).

## useClipboard

```ts
function useClipboard(
  grid: GridInstance,
  options: ClipboardOptions,
): ClipboardHandlers; // { onCopy, onCut, onPaste }

interface ClipboardOptions {
  getCellValue(row: number, col: number): string;
  onPaste?(changes: CellChange[]): void;
  onCut?(changes: CellChange[]): void;
  onCopyTruncated?(): void;
}
```

Spread the result next to `gridProps`. See
[Selection and clipboard](/guide/selection-and-clipboard).

## useRowMeasurement

```ts
function useRowMeasurement(
  grid: GridInstance,
): (index: number) => RefCallback<HTMLElement>;
```

Returns a ref factory: `ref={measure(row.index)}`. The ref for a given index
is the same function on every render, so rows aren't detached and observed
again each time the grid re-renders.

## useGridState

```ts
function useGridState(grid: GridInstance): GridState;

interface GridState {
  active: CellAddress; // the cell with the tab stop
  selection: Selection; // readonly CellRange[]
  editing: boolean;
}
```

## Types

`CellAddress`, `CellChange`, `CellRange`, `ColumnDef`, `ColumnPin`,
`GridInstance`, `GridOptions`, `GridState`, `SortDirection`, `SortKey`,
`SortValue`, `VirtualColumn` and `VirtualItem` are re-exported from
[`@gridwright-js/core`](./core), so a React app only needs to import from
`@gridwright-js/react`.

```ts
interface CellAddress {
  row: number;
  col: number;
}
interface CellRange {
  anchor: CellAddress;
  focus: CellAddress;
}
interface CellChange {
  row: number;
  col: number;
  value: string;
}
```

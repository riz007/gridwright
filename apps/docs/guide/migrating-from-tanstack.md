# Migrating from TanStack Table

TanStack Table is a headless _table model_. gridwright is headless _grid
behaviour_: virtualization, keyboard, focus, selection, clipboard and ARIA.
They overlap on columns, sorting and filtering, so there are two ways to
switch.

## Do you need to?

Stay with TanStack Table if you use grouping, aggregation, tree data,
pagination or faceted filters. gridwright has none of these. Stay with it, too,
if your table is small enough not to need virtualization: a real `<table>` is
the most accessible option there is.

gridwright replaces the code you write _around_ TanStack Table: the TanStack
Virtual setup, the `onKeyDown` handler, focus management and copy and paste.

## Keep the table model, replace the rendering

The smaller step. TanStack still sorts and filters, and gridwright renders the
result:

```tsx
const rows = table.getRowModel().rows;
const columns = table.getVisibleLeafColumns();

const grid = useGrid({
  rowCount: rows.length,
  columnCount: columns.length,
  columnWidth: useCallback((col) => columns[col].getSize(), [columns]),
  rowHeight: 32,
  headerHeight: 34,
});

const getCellValue = (row: number, col: number) =>
  String(rows[row].getValue(columns[col].id) ?? "");
```

Then render rows and cells as in [Getting started](./getting-started), and
remove `useVirtualizer`.

One gap to know about: gridwright doesn't see TanStack reorder the rows, so
the selection stays on the same positions after a sort. Call
`grid.setSelection([])` when the sorting changes. Row heights you measure are
remembered by position too, until each row is rendered again.

## Replace both

| TanStack Table and Virtual                             | gridwright                                                      |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| `useTable({ data, columns })`                          | `useGrid({ rowCount, ...columns.layout })`; you keep the data   |
| `useVirtualizer` for rows                              | `useRowVirtualizer(grid)`                                       |
| `useVirtualizer({ horizontal: true })`                 | `useColumnVirtualizer(grid)`                                    |
| `virtualizer.measureElement`                           | `measureRows: true` and `useRowMeasurement(grid)`               |
| `columnHelper.accessor("name", { size })`              | `useColumnModel([{ id: "name", width }])`                       |
| `cell.getValue()`                                      | your own `getCellValue(row, col)`                               |
| `sorting` state, `getToggleSortingHandler()`           | `sort` state, `useHeaderControls(grid, { sort, onSortChange })` |
| `createSortedRowModel()`, `createFilteredRowModel()`   | `useRowOrder({ sort, getSortValue, filter })`                   |
| `columnSizing`, `header.getResizeHandler()`            | `columns.resize`, `headers.getResizeHandleProps(col)`           |
| `columnOrder`, `columnVisibility`, `columnPinning`     | `columns.move`, `columns.setHidden`, `columns.pin`              |
| `row.getIsSelected()`                                  | `aria-selected` from `getCellProps`; `Shift+Space` for rows     |
| Keyboard, focus, clipboard, `aria-rowindex` you wrote  | `useGridNavigation(grid)` and `useClipboard(grid, …)`           |
| Grouping, aggregation, expanding, pagination, faceting | not available                                                   |

Differences that catch people out:

- **Rows are numbers, not objects.** Callbacks get `(row, col)` positions. With
  sorting or filtering, map them with `toDataRow`.
- **One filter function.** There's no per-column filter state. Build one
  `filter(row)` from whatever filter UI you have.
- **Selection is cell ranges**, as in a spreadsheet, not a set of row ids. If
  you need checkboxes for rows, keep that set yourself.
- **Blank values sort last** in both directions, without `sortUndefined`.

# Sorting and filtering

gridwright doesn't hold your data, so it can't sort it. `useRowOrder` works
out which of your rows shows at each position instead. Your array is not
copied or reordered.

```tsx
const [sort, setSort] = useState<readonly SortKey[]>([]);
const [query, setQuery] = useState("");

const getSortValue = useCallback(
  (row: number, column: string) => people[row][column],
  [people],
);
const filter = useMemo(
  () => (query ? (row: number) => people[row].city.includes(query) : undefined),
  [people, query],
);

const { layout, toDataRow } = useRowOrder({
  rowCount: people.length,
  sort,
  getSortValue,
  filter,
});

const grid = useGrid({ ...layout, ...columns.layout, rowHeight: 32 });
```

From here on the grid's row numbers are positions on screen. Use `toDataRow`
wherever you go from a grid row to your data, in both directions:

```tsx
const getCellValue = (row: number, col: number) =>
  people[toDataRow(row)][columns.visible[col].id];

const onPaste = (changes: CellChange[]) =>
  save(changes.map((c) => ({ ...c, row: toDataRow(c.row) })));
```

::: warning Keep the options stable
The order is recomputed when `sort`, `getSortValue` or `filter` is a new
value. Wrap them in `useCallback` or `useMemo`, or every render sorts again.
:::

## How values compare

- Numbers, dates and booleans compare as numbers. Return a number from
  `getSortValue`, not its formatted text.
- If a column contains any string, all of it compares as text, in the user's
  locale, with digits compared by value ("item 9" before "item 10").
- Blank values (`null`, `undefined`, `""`, `NaN`) go last in both directions.
- Ties keep their original order, or go to the next sort key.

## Sorting from the headers

`useHeaderControls` adds `aria-sort`, click and <kbd>Enter</kbd> to the header
cells. Each press goes from ascending to descending to unsorted.
<kbd>Shift</kbd>+click or <kbd>Shift</kbd>+<kbd>Enter</kbd> adds a second
sort key.

```tsx
const headers = useHeaderControls(grid, {
  columns,
  getColumnLabel: (column) => column.label,
  sort,
  onSortChange: setSort,
});
```

## What happens to focus and selection

- The active cell stays at its position. If a filter removes that position,
  focus moves to the nearest cell that still exists. It never falls out of
  the grid.
- The selection is cleared, because the same positions now hold other rows.
- An open editor is closed without saving.
- Measured row heights move with their rows.

## Sorting on the server

Skip `useRowOrder`. Use `useHeaderControls` for the headers, send `sort` to
your server, and render what comes back.

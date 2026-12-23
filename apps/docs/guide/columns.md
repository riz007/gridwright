# Columns

`useGrid` only needs a `columnCount` and a `columnWidth`. When users can
resize, reorder, pin or hide columns, use `useColumnModel` to hold that state
and `useHeaderControls` to put it on the headers.

```tsx
import {
  useColumnModel,
  useGrid,
  useHeaderControls,
} from "@gridwright-js/react";

const columns = useColumnModel([
  { id: "id", label: "ID", width: 80, pin: "start" },
  { id: "name", label: "Name", width: 180 },
  { id: "city", label: "City", width: 140, minWidth: 80, maxWidth: 300 },
  { id: "total", label: "Total", width: 120, pin: "end" },
]);

const grid = useGrid({
  rowCount,
  ...columns.layout,
  rowHeight: 32,
  headerHeight: 34,
});
```

`columns.visible[col]` is the column at grid index `col`. Your own fields,
like `label` here, are kept:

```tsx
const getCellValue = (row: number, col: number) =>
  people[row][columns.visible[col].id];
```

To remember a user's layout, save `columns.all` and pass it back in as the
initial value.

## Pinned columns

Columns with `pin: "start"` or `pin: "end"` are always rendered and stay at
their edge. They live in the same row element as the other cells, so a screen
reader still sees one row. That means the pinning itself is CSS, using the
numbers on each virtual column:

```tsx
function cellStyle(col: VirtualColumn): CSSProperties {
  return {
    width: col.size,
    marginInlineStart: col.gapBefore,
    marginInlineEnd: col.gapAfter,
    ...(col.pin === "start" && {
      position: "sticky",
      insetInlineStart: col.inset,
      zIndex: 1,
    }),
    ...(col.pin === "end" && {
      position: "sticky",
      insetInlineEnd: col.inset,
      zIndex: 1,
    }),
  };
}
```

Three things to get right:

- Give rows the full content `width`. A sticky cell can't leave its row.
- Give cells an opaque background, or scrolled cells show through.
- Leave room for the unpinned columns. If the pinned ones are wider than the
  viewport, nothing else can be reached.

Moving to a cell with the keyboard always scrolls it clear of the pinned
columns.

## Resizing and reordering

```tsx
const headers = useHeaderControls(grid, {
  columns,
  getColumnLabel: (column) => column.label,
});

<div
  {...nav.getHeaderCellProps(col.index)}
  {...headers.getHeaderProps(col.index)}
>
  {columns.visible[col.index].label}
  <span
    {...headers.getResizeHandleProps(col.index)}
    className="resize-handle"
  />
</div>;
```

Everything a drag can do also has a key, on the focused header cell:

| Keys                                                       | What happens                         |
| ---------------------------------------------------------- | ------------------------------------ |
| <kbd>Shift</kbd>+<kbd>←</kbd> <kbd>→</kbd>                 | Resize the column by 10px            |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>←</kbd> <kbd>→</kbd> | Move the column; focus moves with it |

Dragging a header moves it, and dragging the handle resizes. A column can only
move within its own group: pinned columns stay pinned. Pass
`reorderable: false` to turn moving off.

The handle needs a size and a position:

```css
.resize-handle {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  width: 7px;
  cursor: col-resize;
  touch-action: none;
}
```

## Right-to-left

Pass `direction: "rtl"` to `useGrid` and put `dir="rtl"` on the container.
The arrow keys then follow the screen. Pinning is already logical: `start` is
the right-hand edge. Use logical CSS properties (`inset-inline-start`,
`margin-inline-start`) as the examples here do.

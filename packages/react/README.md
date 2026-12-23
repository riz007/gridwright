# @gridwright-js/react

Headless, virtualized data grid hooks for React 19, built so that keyboard and
screen-reader users get a working grid at a million rows.

> **Beta.** Everything planned for 1.0 is in and the API is meant to be final.

```bash
npm install @gridwright-js/react
```

**[Documentation and live demo](https://riz007.github.io/gridwright/)**

You render plain DOM with your own styles. The hooks handle the parts that are
hard to get right:

- Row and column virtualization, with fixed or measured row heights.
- The focused cell stays mounted however far you scroll, so focus never falls
  back to `<body>`.
- Roving tabindex (one tab stop), plus true `aria-rowcount`, `aria-rowindex`
  and `aria-colindex` whatever is rendered.
- The WAI-ARIA grid keyboard map, with Excel-style Ctrl+arrow, Shift+arrow
  range selection, Ctrl+A and Shift/Ctrl+Space.
- Copy as TSV and HTML, and paste with a real TSV parser, so quoted tabs and
  newlines survive a round trip through Excel or Google Sheets.
- Pinned, resizable and reorderable columns, sorting and filtering, and cell
  editing, all usable from the keyboard.
- A live region that tells screen-reader users what focus alone can't.
- SSR renders a stable first window that hydrates without mismatches.

## Example

```tsx
import {
  useClipboard,
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useRowVirtualizer,
  type CellChange,
} from "@gridwright-js/react";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 36;

interface PeopleGridProps {
  rowCount: number;
  columns: string[];
  getValue(row: number, col: number): string;
  onChange(changes: CellChange[]): void;
}

export function PeopleGrid({
  rowCount,
  columns: labels,
  getValue,
  onChange,
}: PeopleGridProps) {
  const grid = useGrid({
    rowCount,
    columnCount: labels.length,
    rowHeight: ROW_HEIGHT,
    columnWidth: 140,
    headerHeight: HEADER_HEIGHT,
  });
  const rows = useRowVirtualizer(grid);
  const columns = useColumnVirtualizer(grid);
  const nav = useGridNavigation(grid);
  const clipboard = useClipboard(grid, {
    getCellValue: getValue,
    onPaste: onChange,
    onCut: onChange,
  });
  const { width, height } = grid.getContentSize();

  return (
    <div {...nav.gridProps} {...clipboard} aria-label="People" className="grid">
      <div style={{ width, height, position: "relative" }}>
        <div
          {...nav.headerGroupProps}
          className="grid-header"
          style={{ height: HEADER_HEIGHT }}
        >
          <div {...nav.getRowProps(-1)} className="grid-row">
            {columns.map((col) => (
              <div
                key={col.index}
                {...nav.getHeaderCellProps(col.index)}
                className="grid-cell"
                style={{
                  position: "absolute",
                  left: col.start,
                  width: col.size,
                }}
              >
                {labels[col.index]}
              </div>
            ))}
          </div>
        </div>
        <div {...nav.bodyGroupProps}>
          {rows.map((row) => (
            <div
              key={row.index}
              {...nav.getRowProps(row.index)}
              className="grid-row"
              style={{
                height: row.size,
                transform: `translateY(${HEADER_HEIGHT + row.start}px)`,
              }}
            >
              {columns.map((col) => (
                <div
                  key={col.index}
                  {...nav.getCellProps({ row: row.index, col: col.index })}
                  className="grid-cell"
                  style={{
                    position: "absolute",
                    left: col.start,
                    width: col.size,
                  }}
                >
                  {getValue(row.index, col.index)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

The grid never changes your data: paste and cut hand you a list of
`{ row, col, value }` changes to apply however you like.

### Styles you must provide

No CSS ships with the package, and the prop getters return no `style`. The
scroll container needs at least:

```css
.grid {
  height: 480px; /* any explicit height */
  overflow: auto;
  position: relative;
  contain: strict;
  /* gridwright corrects scroll itself; browser anchoring would double it */
  overflow-anchor: none;
}
.grid-header {
  position: sticky;
  top: 0;
  z-index: 1;
}
.grid-row {
  position: absolute;
  top: 0;
  left: 0;
}
```

Style focus with `[tabindex="0"]:focus` and selection with
`[aria-selected="true"]`.

### Rows of different heights

Pass `measureRows: true` to `useGrid` (with `rowHeight` as the estimate), and
attach the ref from `useRowMeasurement(grid)` to each row: `ref={measure(row.index)}`.
Give rows `minHeight` instead of `height`. When a row above the viewport turns
out taller or shorter than estimated, the scroll position is corrected in the
same frame, so the content you're looking at doesn't jump.

## Hooks

| Hook                               | Returns                                                              |
| ---------------------------------- | -------------------------------------------------------------------- |
| `useGrid(options)`                 | The grid instance. Options are re-read on every render.              |
| `useRowVirtualizer(grid)`          | Rows to render: `{ index, start, size }[]`.                          |
| `useColumnVirtualizer(grid)`       | Columns to render, same shape.                                       |
| `useGridNavigation(grid)`          | Prop getters for the grid, row groups, rows, cells and header cells. |
| `useClipboard(grid, options)`      | `onCopy` / `onCut` / `onPaste` handlers for the grid element.        |
| `useRowMeasurement(grid)`          | A ref factory for measured rows.                                     |
| `useGridState(grid)`               | `{ active, selection, editing }`.                                    |
| `useColumnModel(columns)`          | Column order, widths, pinning and visibility.                        |
| `useHeaderControls(grid, options)` | Header props for sorting, resizing and reordering.                   |
| `useRowOrder(options)`             | Sorted and filtered row order, without touching your data.           |
| `useCellEditing(grid, options)`    | Props for the editor in the active cell.                             |
| `useAnnouncements(grid)`           | Props for a live region, and `announce()`.                           |

All state lives in a framework-free store from
[`@gridwright-js/core`](https://www.npmjs.com/package/@gridwright-js/core), which
you can also use directly.

## License

MIT

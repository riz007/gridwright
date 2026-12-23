# Getting started

## Install

::: code-group

```bash [npm]
npm install @gridwright-js/react
```

```bash [pnpm]
pnpm add @gridwright-js/react
```

```bash [yarn]
yarn add @gridwright-js/react
```

:::

`@gridwright-js/core` comes with it. React 19 is a peer dependency.

## A first grid

Four hooks make a grid. `useGrid` creates the store, the two virtualizers say
which rows and columns to render, and `useGridNavigation` returns prop getters
that carry the ARIA, the roving tabindex and the keyboard handling.

```tsx
import {
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useRowVirtualizer,
  type VirtualColumn,
} from "@gridwright-js/react";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 34;

interface PeopleGridProps {
  rowCount: number;
  labels: string[];
  getValue(row: number, col: number): string;
}

export function PeopleGrid({ rowCount, labels, getValue }: PeopleGridProps) {
  const grid = useGrid({
    rowCount,
    columnCount: labels.length,
    rowHeight: ROW_HEIGHT,
    columnWidth: 150,
    headerHeight: HEADER_HEIGHT,
  });
  const rows = useRowVirtualizer(grid);
  const columns = useColumnVirtualizer(grid);
  const nav = useGridNavigation(grid);
  const { width, height } = grid.getContentSize();

  return (
    <div {...nav.gridProps} aria-label="People" className="grid">
      <div style={{ width, height, position: "relative" }}>
        <div
          {...nav.headerGroupProps}
          className="grid-header"
          style={{ width, height: HEADER_HEIGHT }}
        >
          <div {...nav.getRowProps(-1)} className="grid-row">
            {columns.map((col) => (
              <div
                key={col.index}
                {...nav.getHeaderCellProps(col.index)}
                className="grid-cell"
                style={cellStyle(col)}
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
                width,
                height: row.size,
                transform: `translateY(${HEADER_HEIGHT + row.start}px)`,
              }}
            >
              {columns.map((col) => (
                <div
                  key={col.index}
                  {...nav.getCellProps({ row: row.index, col: col.index })}
                  className="grid-cell"
                  style={cellStyle(col)}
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

// Cells flow in a row; the margins cover the columns that aren't rendered. The
// focused column is always rendered, even when it is far from the others.
function cellStyle(col: VirtualColumn) {
  return {
    width: col.size,
    marginInlineStart: col.gapBefore,
    marginInlineEnd: col.gapAfter,
  };
}
```

A few things to notice:

- **Body rows are indexed from 0.** The header row is `-1`. Every address in
  gridwright uses that scheme, so the header is reachable with the keyboard
  like any other row.
- **`row.start` is relative to the body**, so add the header height when you
  position a row.
- **You render whatever the virtualizers return.** They always include the
  focused row and column, wherever they are, so you don't have to.

## Styles you must provide

gridwright ships no CSS, and its prop getters never set `style`. The minimum
that makes the example above work:

```css
.grid {
  height: 480px; /* an explicit height: contain: strict needs one */
  overflow: auto;
  position: relative;
  contain: strict;
  /* gridwright corrects the scroll position itself when rows are measured;
     the browser's scroll anchoring would correct it a second time. */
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
  inset-inline-start: 0;
  display: flex;
}

.grid-header .grid-row {
  position: static;
  height: 100%;
}

.grid-cell {
  flex: none;
  box-sizing: border-box;
  overflow: hidden;
  user-select: none; /* dragging selects cells, not text */
}

/* State lives in attributes, so style those. */
.grid-cell[aria-selected="true"] {
  background: #dbe8ff;
}
.grid-cell[tabindex="0"]:focus {
  outline: 2px solid #1a56db;
  outline-offset: -2px;
}
```

The demo on the [home page](/) uses exactly this structure. Its styles are in
the docs' [`custom.css`](https://github.com/riz007/gridwright/blob/main/apps/docs/.vitepress/theme/custom.css).

## Next

- Pinning, resizing and reordering: [Columns](./columns)
- [Sorting and filtering](./sorting-and-filtering)
- [Editing](./editing)
- Telling screen-reader users what changed: [Announcements](./announcements)
- Rows whose height depends on their content: [Rows of different heights](./variable-row-heights)
- Copy and paste: [Selection and clipboard](./selection-and-clipboard)
- What each key does: [Keyboard](./keyboard)

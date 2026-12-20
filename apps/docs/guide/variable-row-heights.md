# Rows of different heights

When a row's height depends on its content (wrapped text, multi-line notes),
the grid can't know it until the row is rendered. Turn on measuring and
gridwright will estimate, render, measure, and correct.

<GridDemo :rows="100000" variable />

Every seventh row in this demo has a note of one to three lines.

## Setting it up

1. Pass `measureRows: true`. `rowHeight` becomes the estimate used for rows
   that haven't been rendered yet.
2. Attach the ref from `useRowMeasurement` to each row.
3. Give rows a `minHeight` instead of a `height`, so they can grow.

```tsx
const grid = useGrid({
  rowCount,
  columnCount,
  rowHeight: 32, // estimate
  measureRows: true,
  columnWidth,
  headerHeight: HEADER_HEIGHT,
});
const measure = useRowMeasurement(grid);

const rowElements = rows.map((row) => (
  <div
    key={row.index}
    {...nav.getRowProps(row.index)}
    ref={measure(row.index)}
    className="grid-row"
    style={{
      minHeight: 32,
      transform: `translateY(${HEADER_HEIGHT + row.start}px)`,
    }}
  >
    {/* cells */}
  </div>
));
```

Cells must be in normal flow for the row to take their height. The
`marginLeft` layout from [Getting started](./getting-started#a-first-grid)
works; absolutely positioned cells don't.

## What happens when a row is measured

One `ResizeObserver` watches every mounted row. When a row turns out taller or
shorter than its estimate, two things change in the same frame, before the
browser paints:

- Every row below it moves.
- If the row was **above** the top of the viewport (it was measured while
  sitting in the overscan band as you scroll up), the scroll position is
  adjusted by the same amount, so the rows you're reading don't jump.

That second part is why the scroll container needs `overflow-anchor: none`.
Browsers have their own scroll anchoring, and it would apply the correction a
second time.

Row offsets are kept in a Fenwick tree, so finding the row at a scroll
position and updating a measured height both take O(log n) time, at a million
rows as at a hundred.

## A note on the estimate

A good estimate keeps the scrollbar honest: the total height is the sum of
measured rows plus the estimate for every row not yet seen. If most of your
rows are one line, estimate one line. The scrollbar thumb will drift slightly
as taller rows are discovered; that's expected.

## Why one shared observer

The alternatives are one `ResizeObserver` per row, or reading
`getBoundingClientRect()` for every row after each render. All three were
[benchmarked](/benchmarks#measuring-row-heights) and performed the same
within noise. The shared observer won on other grounds: it's one object
rather than one per row, and unlike reading sizes after each render, it also
notices rows that change size without a re-render (a web font finishing
loading, an image arriving).

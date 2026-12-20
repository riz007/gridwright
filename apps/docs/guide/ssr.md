# Server rendering

Every hook renders without `window`, so a grid works with React's server
rendering, Next.js and other SSR setups.

On the server there's no viewport to measure, so gridwright renders a first
window based on `initialViewport`, which defaults to 1024 × 600 pixels. The
markup is deterministic: the same options produce the same HTML, so
hydration doesn't mismatch. Once the page is running in a browser, the grid
measures the real viewport and renders the rows that fit.

```ts
const grid = useGrid({
  rowCount,
  columnCount,
  rowHeight: 32,
  columnWidth: 150,
  // Roughly the size the grid will have on the page, so the server renders
  // about the right number of rows.
  initialViewport: { width: 1200, height: 480 },
});
```

Measuring rows, observing the viewport and binding scroll all happen in
layout effects, which don't run on the server.

The library's test suite renders a 100,000-row grid with `renderToString`,
hydrates it, and checks that React reports no mismatches and that exactly one
cell is a tab stop.

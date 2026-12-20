# gridwright

A headless, virtualized data grid engine for React where accessibility is a
requirement, not a feature flag.

> **Status: alpha.** `0.1.0-alpha.0` is the first prerelease, published under
> the `alpha` tag. The API will change; pin the exact version.

```bash
npm install @gridwright-js/react@alpha
```

**[Documentation and live demo](https://riz007.github.io/gridwright/)**

TanStack Table gives you a great headless table model and leaves virtualization,
keyboard navigation, selection and clipboard to you. Canvas grids are fast but
invisible to screen readers. gridwright sits in between: it handles the
behaviour and the geometry, and you render plain DOM with whatever styling you
already use.

- `@gridwright-js/core` — geometry, keyboard resolution, selection, clipboard
  serialization. No dependencies, no DOM, no React.
- `@gridwright-js/react` — hooks that bind core to React 19.

## What works today

- Fixed and measured row heights (Fenwick tree, O(log n) lookups), with scroll
  compensation when a row above the viewport changes size
- Horizontal virtualization
- Scaled scrolling past the browser's maximum element height (tested at 1M rows)
- The focused cell stays mounted however far you scroll, so focus is never
  dropped to `<body>`
- Roving tabindex, true `aria-rowcount` / `aria-rowindex` / `aria-colindex`
- The APG grid keyboard map, plus Excel-style Ctrl+arrow and range selection
- Copy as TSV + HTML, paste with a real TSV parser (quoted tabs and newlines
  survive), Excel-style tiling into a selected range
- SSR: a deterministic first window that hydrates without mismatches

Not yet: editing, live-region announcements, column pinning/resize/reorder,
sort and filter hooks.

## Sketch

```tsx
const grid = useGrid({
  rowCount,
  columnCount,
  rowHeight: 32,
  columnWidth,
  headerHeight: 36,
});
const rows = useRowVirtualizer(grid);
const columns = useColumnVirtualizer(grid);
const nav = useGridNavigation(grid);

return (
  <div {...nav.gridProps} aria-label="People" className="grid">
    <div style={grid.getContentSize()}>
      <div {...nav.bodyGroupProps}>
        {rows.map((row) => (
          <div
            key={row.index}
            {...nav.getRowProps(row.index)}
            style={{
              position: "absolute",
              transform: `translateY(${36 + row.start}px)`,
            }}
          >
            {columns.map((col) => (
              <div
                key={col.index}
                {...nav.getCellProps({ row: row.index, col: col.index })}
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
```

The complete version, with a sticky header, measured rows and clipboard, is
[apps/playground/src/Grid.tsx](apps/playground/src/Grid.tsx).

### Styles you must provide

gridwright ships no CSS and its prop getters return no `style`. The scroll
container needs, at minimum:

```css
.grid {
  overflow: auto;
  contain: strict; /* and therefore an explicit height */
  overflow-anchor: none; /* gridwright corrects scroll itself; browser anchoring would double it */
}
```

## Development

Needs Node 20+ and pnpm.

```bash
pnpm install
```

```bash
pnpm dev          # playground on http://localhost:5274 (?rows=1000000, ?variable=1)
```

```bash
pnpm test         # unit + component tests (Vitest)
```

```bash
pnpm e2e          # Playwright; PW_CHANNEL=chrome uses your installed Chrome
```

```bash
pnpm docs:dev     # documentation site on http://localhost:5277
```

```bash
pnpm bench        # performance budgets; see packages/bench/README.md
```

```bash
pnpm format       # Prettier; CI runs format:check and fails on drift
```

```bash
pnpm run ci       # everything CI runs (plain `pnpm ci` is pnpm's clean install)
```

## License

MIT

# @gridwright-js/core

The framework-free engine behind
[`@gridwright-js/react`](https://www.npmjs.com/package/@gridwright-js/react):
virtualization geometry, keyboard navigation, selection and clipboard
serialization for accessible data grids. No dependencies, no DOM access, no
React.

> **Beta.** Everything planned for 1.0 is in and the API is meant to be final.

```bash
npm install @gridwright-js/core
```

**[Documentation](https://riz007.github.io/gridwright/)** · [API reference](https://riz007.github.io/gridwright/api/core)

If you use React, install `@gridwright-js/react` instead; it depends on this
package. Use core directly to write bindings for another framework, or to use
a piece on its own.

## The grid store

```ts
import { createGrid } from "@gridwright-js/core";

const grid = createGrid({
  rowCount: 1_000_000,
  columnCount: 20,
  rowHeight: 32,
  columnWidth: (col) => (col === 0 ? 80 : 140),
});

grid.setViewport(1024, 600);
grid.setScroll({ top: 640_000, left: 0 });
grid.getVirtualRows(); // [{ index, start, size }, …] for the visible rows plus overscan

const unsubscribe = grid.subscribe(render);
grid.handleKey(keyboardEvent); // moves focus or selection per the APG grid map
```

The active cell is always included in `getVirtualRows()` and
`getVirtualColumns()`, however far it is from the viewport, so bindings can
keep it mounted and focused.

## Pieces you can use on their own

- **Geometry**: `createFixedGeometry`, `createVariableGeometry` (a Fenwick tree,
  so offset lookups stay O(log n) at any row count) and `createScrollScale`
  for content taller than browsers allow (`MAX_SCROLL_SIZE`).
- **Navigation**: `resolve(state, key, bounds)` is a pure function from a key
  press to an action.
- **Selection**: ranges with an anchor and a focus, disjoint ranges, and
  `countCells`, which counts overlapping ranges once.
- **Columns**: pure functions to pin, move, resize and hide columns.
- **Row order**: `createRowOrder` sorts and filters into an index map, so your
  data stays where it is.
- **Clipboard**: `serializeTsv` / `parseTsv` (a real parser: quoted tabs and
  newlines survive), `serializeHtml`, `copySelection`, and `resolvePaste`, which
  tiles a copied block across a larger selection the way Excel does.

## License

MIT

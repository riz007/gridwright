# Introduction

gridwright is a headless data grid for React. It handles the parts of a grid
that are hard to get right: virtualization, keyboard navigation, focus,
selection, the clipboard and the ARIA that ties them together. You render
plain `<div>`s with your own styles.

::: info Beta
The features planned for 1.0 are in, and the API is meant to be final. What's
left before 1.0 is listed on the [Accessibility](./accessibility#before-1-0)
page. If something about the API gets in your way, now is the time to
[say so](https://github.com/riz007/gridwright/issues).
:::

## The problem it solves

Virtualization is what lets a grid show a million rows: only the forty or so
rows on screen exist in the DOM. Most virtualized grids get the scrolling
right and break assistive technology along the way:

- **Focus is dropped.** Focus a cell, scroll it out of view, and the row is
  unmounted. Focus falls back to `<body>`, and a keyboard or screen-reader
  user is thrown out of the grid.
- **The counts lie.** A screen reader announces "row 3 of 40" because only
  40 rows are rendered, when the user is on row 50,003 of 100,000.
- **Many tab stops.** Every cell is focusable, so leaving the grid takes a
  thousand presses of Tab.

Canvas-based grids are fast but expose nothing to a screen reader at all.
Table libraries such as TanStack Table give you an excellent data model and
leave virtualization, keyboard handling and selection to you.

gridwright's position is in between: it does the behaviour and the geometry,
it treats the accessibility requirements as acceptance criteria with tests
behind them, and it leaves rendering and styling to you.

## What's in the box

| Package                              | What it does                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| [`@gridwright-js/react`](/api/react) | Hooks and prop getters for React 19. This is what you install.                                                                        |
| [`@gridwright-js/core`](/api/core)   | The engine behind the hooks: geometry, keyboard resolution, selection and clipboard serialization. No dependencies, no DOM, no React. |

What works in this release:

- Row and column virtualization, with fixed or [measured](./variable-row-heights) row heights
- Scrolling past the browser's maximum element height (tested at a million rows)
- The focused cell always stays mounted
- One tab stop, and ARIA counts and indices for the whole grid
- The [WAI-ARIA grid keyboard map](./keyboard), with Excel-style extras
- Range and multi-range [selection, copy and paste](./selection-and-clipboard)
- [Columns](./columns) that pin, resize, reorder and hide, with a key for
  everything a drag does
- [Sorting and filtering](./sorting-and-filtering) without copying your data
- [Cell editing](./editing) with your own inputs
- [Announcements](./announcements) for what focus alone can't tell a
  screen-reader user
- Right-to-left layouts
- [Server rendering](./ssr) without hydration mismatches

Not planned for 1.0: tree data, row grouping, pivoting, export to PDF, and
bindings for other frameworks.

## What it isn't

- **Not a styled component.** There's no `<DataGrid>` to drop in. You write
  the markup, so it fits your design system instead of fighting it.
- **Not a data layer.** gridwright never holds or changes your data. It asks
  you for cell values and tells you what the user pasted or cut.
- **Not for small tables.** If your table has a few hundred rows, a plain
  `<table>` is simpler and more accessible than any virtualized grid.

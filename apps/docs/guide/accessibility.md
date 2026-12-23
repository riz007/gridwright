# Accessibility

gridwright's accessibility requirements are written as acceptance criteria,
each with an automated test where one is possible. This page lists all of
them and says plainly which are done.

|     | Requirement                                                                                                                                     | Status                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A1  | **True counts.** `aria-rowcount` is the total number of rows plus header rows, and `aria-colcount` the total columns, however few are rendered. | Done. Tested at 100, 100,000 and 1,000,000 rows.                                                           |
| A2  | **True indices.** Every rendered row has its absolute `aria-rowindex` and every cell its `aria-colindex`.                                       | Done                                                                                                       |
| A3  | **Focus is never lost.** The focused cell is always in the DOM, however far the grid is scrolled.                                               | Done. The end-to-end test focuses a cell, scrolls 50,000 rows away, and checks focus is still on the cell. |
| A4  | **One tab stop.** Exactly one cell has `tabindex="0"`; Tab leaves the grid.                                                                     | Done                                                                                                       |
| A5  | **Announcements.** Selection size, sort changes, and edit commit or cancel are announced through a polite live region.                          | Done, with [`useAnnouncements`](./announcements). At most one message every 500 ms.                        |
| A6  | **Zero axe violations** at 100 and 100,000 rows, on every CI run.                                                                               | Done                                                                                                       |
| A7  | **Reduced motion.** No smooth-scroll animation when the user prefers reduced motion.                                                            | Done. Scrolling is always instant, even if your CSS sets `scroll-behavior: smooth`.                        |
| A8  | **Manual screen-reader pass** with NVDA and VoiceOver before each minor release.                                                                | **Not yet done.** See [Before 1.0](#before-1-0).                                                           |

## Why focus retention is the hard part

A virtualized grid unmounts rows as they leave the viewport. If the focused
cell's row is unmounted, the browser moves focus to `<body>`. For a keyboard
user, the grid just stopped working. A screen-reader user loses their place
entirely.

gridwright's virtualizers take the active cell as an input and always include
its row and column in what they return, even 50,000 rows away from the
viewport. That one extra row is positioned where it belongs with its own
transform, so it stays out of sight until you scroll back to it.

## What you're responsible for

The prop getters provide the roles, ARIA attributes, tabindex and keyboard
handling. A few things are still up to your markup:

- **Give the grid a name**: `aria-label` or `aria-labelledby` on the element
  that gets `gridProps`.
- **Make focus visible.** Style `[tabindex="0"]:focus`. The grid ships no CSS,
  so there's no focus ring unless you add one.
- **Render the live region** from [`useAnnouncements`](./announcements).
- **Label your editors.** An `<input>` in a cell needs an `aria-label`.
- **Give controls inside cells `tabIndex={-1}`** and another way to reach
  their action. See [Buttons and links in cells](./editing#buttons-and-links-in-cells).
- **Keep header text meaningful.** Screen readers read the column header when
  moving between columns.

## APG conformance checklist

Checked against the
[WAI-ARIA Authoring Practices grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/).
"Tested" means an automated test covers it.

| Pattern asks for                                                                                     | gridwright                                                                 |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `grid`, `row`, `gridcell`, `columnheader` roles, rows inside the grid or a rowgroup                  | Yes, tested with axe                                                       |
| A label on the grid                                                                                  | You provide it                                                             |
| `aria-rowcount`, `aria-colcount`, `aria-rowindex`, `aria-colindex` when not everything is in the DOM | Yes, tested                                                                |
| `aria-sort` on sorted headers                                                                        | With `useHeaderControls`, tested                                           |
| `aria-multiselectable` and `aria-selected`                                                           | Yes, tested                                                                |
| `aria-readonly` on cells that can't be edited                                                        | When `isCellEditable` is set, tested                                       |
| One tab stop; focus moves between cells with a roving tabindex                                       | Yes, tested                                                                |
| Arrow keys, Home, End, Ctrl+Home, Ctrl+End, Page Up, Page Down                                       | Yes, tested                                                                |
| Ctrl+Space, Shift+Space, Ctrl+A, Shift+arrows                                                        | Yes, tested                                                                |
| Enter or F2 to edit, Escape to go back                                                               | Yes, tested                                                                |
| Row headers (`rowheader`) where a cell labels its row                                                | Not built in. Override `role` on that cell after spreading `getCellProps`. |
| Merged cells (`aria-colspan`, `aria-rowspan`)                                                        | Not supported                                                              |

One deliberate difference: with Shift+arrows the far corner of the selection
moves and focus stays on the active cell, as in a spreadsheet. The selection
size is announced so the change isn't silent.

## Before 1.0

These need a person and the real software, so no test here stands in for them:

- A full navigation pass with NVDA on Windows
- The same with VoiceOver on macOS
- A copy and paste round trip through Excel itself. The format is tested; the
  application isn't.

Results will be logged in the table below, with versions.

| Date | Screen reader or app | Browser | Result |
| ---- | -------------------- | ------- | ------ |
| –    | None yet             |         |        |

## Reporting a problem

If gridwright does something wrong with your screen reader, please open an
issue saying which screen reader, browser and operating system, and what you
heard. Accessibility bugs are treated as release blockers.

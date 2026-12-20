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
| A5  | **Announcements.** Selection size, sort changes, and edit commit or cancel are announced through a polite live region.                          | **Not yet.** Planned for the next alpha.                                                                   |
| A6  | **Zero axe violations** at 100 and 100,000 rows, on every CI run.                                                                               | Done                                                                                                       |
| A7  | **Reduced motion.** No smooth-scroll animation when the user prefers reduced motion.                                                            | gridwright never animates scrolling itself. There's no dedicated test yet.                                 |
| A8  | **Manual screen-reader pass** with NVDA and VoiceOver before each minor release.                                                                | **Not yet done** for this alpha.                                                                           |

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
- **Don't put focusable elements in cells** in this release. Interactive cell
  content needs the editing work that hasn't landed yet.
- **Keep header text meaningful.** Screen readers read the column header when
  moving between columns.

## Reporting a problem

If gridwright does something wrong with your screen reader, please open an
issue saying which screen reader, browser and operating system, and what you
heard. Accessibility bugs are treated as release blockers.

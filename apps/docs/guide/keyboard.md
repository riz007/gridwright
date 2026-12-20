# Keyboard

gridwright implements the
[WAI-ARIA data grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/),
with the spreadsheet behaviour people expect on top. On macOS, **Cmd** works
wherever this page says **Ctrl**.

The grid is a single tab stop. Tab moves focus into the grid, onto the cell
that was last active, and the next Tab leaves it.

## Moving

| Keys                                                             | What happens                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd>              | Move one cell. <kbd>↑</kbd> from the first row moves into the header.                         |
| <kbd>Home</kbd> / <kbd>End</kbd>                                 | First / last cell in the row                                                                  |
| <kbd>Ctrl</kbd>+<kbd>Home</kbd> / <kbd>Ctrl</kbd>+<kbd>End</kbd> | First cell of the grid (top-left header cell) / last cell of the grid                         |
| <kbd>Page Up</kbd> / <kbd>Page Down</kbd>                        | Move by a screenful of rows. Paging stays in the body; the header is one <kbd>↑</kbd> away.   |
| <kbd>Ctrl</kbd>+arrow                                            | Jump to the edge of the current block of filled cells, or to the next filled cell (see below) |

Every move scrolls just enough to bring the cell into view, however far away
it was.

## Selecting

Selection follows the spreadsheet model: the active cell stays where it is and
the far corner of the range moves.

| Keys                                                              | What happens                                   |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| <kbd>Shift</kbd>+arrow                                            | Grow or shrink the range by one cell           |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+arrow                            | Grow the range to the edge of the filled block |
| <kbd>Shift</kbd>+<kbd>Home</kbd> / <kbd>End</kbd>                 | Extend to the start / end of the row           |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Home</kbd> / <kbd>End</kbd> | Extend to the first / last cell of the grid    |
| <kbd>Shift</kbd>+<kbd>Page Up</kbd> / <kbd>Page Down</kbd>        | Extend by a screenful                          |
| <kbd>Shift</kbd>+<kbd>Space</kbd>                                 | Select the row                                 |
| <kbd>Ctrl</kbd>+<kbd>Space</kbd>                                  | Select the column                              |
| <kbd>Ctrl</kbd>+<kbd>A</kbd>                                      | Select all                                     |

With the mouse, a click selects a cell, <kbd>Shift</kbd>+click extends the
range, and <kbd>Ctrl</kbd>+click adds a separate range.

Selection keys work in the body only. The header is for moving between
columns.

## Copy, cut and paste

<kbd>Ctrl</kbd>+<kbd>C</kbd>, <kbd>Ctrl</kbd>+<kbd>X</kbd> and
<kbd>Ctrl</kbd>+<kbd>V</kbd> are handled through the browser's own `copy`,
`cut` and `paste` events, not as key presses. That's the only way to write to
and read from the clipboard without a permission prompt. See
[Selection and clipboard](./selection-and-clipboard).

## Ctrl+arrow in detail

This is Excel's behaviour, and it needs to know which cells are empty. Pass
`isCellEmpty` to `useGrid`:

```ts
const grid = useGrid({
  // …
  isCellEmpty: ({ row, col }) => getValue(row, col) === "",
});
```

- From a filled cell whose neighbour is also filled, <kbd>Ctrl</kbd>+arrow
  goes to the last filled cell of that block.
- Otherwise it goes to the next filled cell in that direction.
- It stops at the edge of the grid either way.

Without `isCellEmpty`, <kbd>Ctrl</kbd>+arrow goes straight to the edge of the
grid.

## Editing keys

<kbd>Enter</kbd> or <kbd>F2</kbd> puts the grid into editing mode, and while
editing, <kbd>Escape</kbd> cancels, <kbd>Enter</kbd> commits and moves down,
and <kbd>Tab</kbd> commits and moves right. These are recognised and tracked
in the `editing` field of [`useGridState`](/api/react#usegridstate), but this
release has no editing hook to render an editor with. Building your own
editor on top of that state is possible but unsupported until the editing
hook lands.

## Keys gridwright leaves alone

Anything with <kbd>Alt</kbd> is ignored, so browser and screen-reader
shortcuts keep working. Keys the grid doesn't handle aren't
`preventDefault`ed.

# Selection and clipboard

## Selection

A selection is a list of ranges. Each range has an `anchor` (where it
started) and a `focus` (the corner that moves). The last range is the one
that <kbd>Shift</kbd>+arrow and <kbd>Shift</kbd>+click change, and
<kbd>Ctrl</kbd>+click starts a new one.

```ts
const { active, selection } = useGridState(grid);
// selection: readonly { anchor: CellAddress; focus: CellAddress }[]
```

gridwright never lists the selected cells: selecting a million rows costs the
same as selecting one. To show selection, style
`[aria-selected="true"]`, which the cell prop getter sets. To count cells,
use `countCells`, which counts cells covered by overlapping ranges once:

```ts
import { countCells } from "@gridwright-js/core";

countCells(selection); // e.g. 1,250
```

## Copy and paste

Add `useClipboard` and spread its handlers next to `gridProps`:

```tsx
const clipboard = useClipboard(grid, {
  getCellValue: (row, col) => getValue(row, col),
  onPaste: (changes) => applyChanges(changes),
  onCut: (changes) => applyChanges(changes),
});

<div {...nav.gridProps} {...clipboard} aria-label="People">
```

Both callbacks receive a single array of `{ row, col, value }`. gridwright
never changes your data; applying the changes, validating them, or rejecting
them is up to you.

### What gets copied

The selection is written to the clipboard twice:

- **`text/plain`** as tab-separated values. Fields containing a tab, a newline
  or a double quote are wrapped in quotes, with inner quotes doubled. This is
  what Excel, Numbers and Google Sheets read.
- **`text/html`** as a `<table>`, so pasting into a document or an email keeps
  the structure.

A selection made of several ranges can't be represented as one table, so only
the first range is copied. [`useAnnouncements`](./announcements) says so, and
`onCopyTruncated` is called so you can show it as well.

Cut copies first, then calls `onCut` with an empty string for every copied
cell.

### Where a paste lands

The clipboard text is parsed by a real TSV parser rather than split on line
breaks, so a quoted cell containing a newline arrives as one cell. Then:

| You selected                                                     | The pasted block…                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| A single cell                                                    | …is pasted with its top-left corner there, extending down and right |
| A range smaller than the block                                   | …is pasted whole from the range's top-left corner, past the range   |
| A range that's an exact multiple of the block in both directions | …is repeated to fill the range, like Excel                          |
| Any other range                                                  | …is pasted once from the top-left corner                            |

Changes never go past the last row or column of the grid. Rows of different
lengths are padded with empty strings.

Try it in the demo below: copy a few cells from a spreadsheet, select a cell
here, and paste. The edits are kept in the page's memory.

<GridDemo :rows="1000" />

### When the clipboard events fire

The handlers do nothing while the grid is in editing mode, so a text input
inside a cell gets normal copy and paste. Paste also does nothing when focus
is on a header cell.

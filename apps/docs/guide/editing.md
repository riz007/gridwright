# Editing

Say which cells can be edited, and render an editor in the one that is being
edited:

```tsx
const grid = useGrid({
  // …
  isCellEditable: ({ col }) => col !== 0,
});

const editing = useCellEditing(grid, {
  getCellValue,
  onEdit: ({ row, col, value }) => save(row, col, value),
});

<div {...nav.getCellProps(cell)}>
  {editing.isEditing(cell) ? (
    <input {...editing.editorProps} aria-label={labels[cell.col]} />
  ) : (
    getCellValue(cell.row, cell.col)
  )}
</div>;
```

`onEdit` is called once per edit, and only if the value changed. As with
paste, gridwright doesn't touch your data: validate the value, then store it or
don't.

## Keys

| Keys                                                 | What happens                                                |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| <kbd>Enter</kbd>, <kbd>F2</kbd> or double-click      | Start editing                                               |
| <kbd>Enter</kbd> / <kbd>Shift</kbd>+<kbd>Enter</kbd> | Save and move down / up                                     |
| <kbd>Tab</kbd> / <kbd>Shift</kbd>+<kbd>Tab</kbd>     | Save and move right / left                                  |
| <kbd>Escape</kbd>                                    | Cancel; the old value comes back and the cell keeps focus   |
| Everything else                                      | Goes to the editor, so arrows move the caret as they should |

Clicking another cell or leaving the grid saves too. Scrolling away doesn't
close the editor: its row stays mounted, like any focused cell. While an input
method editor is composing, <kbd>Enter</kbd> picks the candidate instead of
saving.

Cells that `isCellEditable` rejects get `aria-readonly="true"`.

## Other editors

`editorProps` fits an `<input>`, a `<textarea>` or a `<select>`. For anything
else, such as a date picker, leave `editorProps` out, move focus into your
editor when it mounts, and call `editing.commit(value)` or
`editing.cancel()`. Both return focus to the cell.

## Buttons and links in cells

A control inside a cell keeps its own keys while it has focus, and
<kbd>Escape</kbd> returns focus to the cell. Give it `tabIndex={-1}` so the
grid remains one tab stop, and offer its action another way for keyboard
users, since <kbd>Tab</kbd> won't reach it.

# Announcements

A screen reader reads the cell that gets focus. It can't tell that a sort
happened, that 200 cells are now selected, or that an edit was cancelled.
`useAnnouncements` says those through a polite live region:

```tsx
const { regionProps, announce } = useAnnouncements(grid);

return (
  <>
    <div {...nav.gridProps} aria-label="People">
      …
    </div>
    <p {...regionProps} className="visually-hidden" />
  </>
);
```

Put the region outside the grid element, and hide it visually without
`display: none`, which would silence it:

```css
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
```

The other hooks find it by themselves. It speaks for selection size, sorting,
saved and cancelled edits, column moves and resizes, and a copy that took only
the first of several ranges. There is at most one message every half second:
during a burst, such as holding <kbd>Shift</kbd>+<kbd>↓</kbd>, only the latest
is kept.

`announce("Row added")` sends your own message through the same queue.

## Translating

```tsx
const messages = {
  selection: (cells: number) => `${cells} Zellen ausgewählt`,
  editSaved: () => "Änderung gespeichert",
};

useAnnouncements(grid, { messages });
```

Keep the object stable by defining it outside the component. The full list is
the `GridMessages` type, and `defaultMessages` has the English text.

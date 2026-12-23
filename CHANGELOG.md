# Changelog

Both packages, `@gridwright-js/core` and `@gridwright-js/react`, are released
together under the same version.

## 1.0.0-beta.0

### Added

- Pinned columns (`pinnedStart`, `pinnedEnd`), and `useColumnModel` for order,
  width, pinning and visibility.
- `useHeaderControls`: sort, resize and reorder from the column headers, by
  mouse and keyboard.
- `useRowOrder`: sorting and filtering as a row mapping. Measured row heights
  follow their rows.
- `useCellEditing`, with `isCellEditable` on the grid.
- `useAnnouncements`: a live region for selection size, sorting, edits and
  column changes.
- Selecting a range by dragging with the mouse.
- Right-to-left layouts (`direction: "rtl"`).

### Changed

- **Breaking:** Enter and F2 only start an edit in cells that `isCellEditable`
  allows. Before, every body cell entered editing mode.
- **Breaking:** `getVirtualColumns` and `useColumnVirtualizer` return
  `VirtualColumn`, which adds `gapBefore`, `gapAfter`, `pin` and `inset`.
- The selection is cleared when it reaches past the end of the data, or when
  rows or columns are rearranged.
- Scrolling from the keyboard is always instant, whatever `scroll-behavior`
  says.
- Keys pressed in a control inside a cell go to that control. Escape returns
  to the cell.

### Fixed

- Focus no longer drops to the page when the focused row is filtered out.

## 0.1.0-alpha.0

First release: row and column virtualization, measured rows, the APG keyboard
map, range selection, clipboard and server rendering.

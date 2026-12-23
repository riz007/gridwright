import { describe, expect, it, vi } from "vitest";
import { createGrid, type GridOptions } from "./create-grid";

const base: GridOptions = {
  rowCount: 100_000,
  columnCount: 50,
  rowHeight: 32,
  columnWidth: 120,
  headerHeight: 32,
  initialViewport: { width: 1200, height: 632 },
  overscanRows: 2,
  overscanColumns: 1,
};

const indices = (items: readonly { index: number }[]) =>
  items.map((item) => item.index);

describe("createGrid", () => {
  it("renders a deterministic first window before anything is measured", () => {
    const grid = createGrid(base);
    // 600px of body at 32px is 19 rows (the 19th partly), plus 2 overscan.
    expect(indices(grid.getVirtualRows())).toEqual(
      Array.from({ length: 21 }, (_, i) => i),
    );
    expect(indices(grid.getVirtualColumns())).toEqual(
      Array.from({ length: 11 }, (_, i) => i),
    );
    expect(grid.getContentSize()).toEqual({
      width: 50 * 120,
      height: 100_000 * 32 + 32,
    });
  });

  it("only produces a new rows snapshot when the window changes", () => {
    const grid = createGrid(base);
    const first = grid.getVirtualRows();
    // 5px down still shows exactly rows 0-18.
    grid.setScroll({ top: 5, left: 0 });
    expect(grid.getVirtualRows()).toBe(first);
    grid.setScroll({ top: 3200, left: 0 });
    expect(grid.getVirtualRows()).not.toBe(first);
    // Row 0 still holds focus, so it rides along ahead of the window.
    expect(indices(grid.getVirtualRows()).slice(0, 2)).toEqual([0, 98]);
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const grid = createGrid(base);
    const listener = vi.fn();
    const unsubscribe = grid.subscribe(listener);
    grid.setScroll({ top: 100, left: 0 });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    grid.setScroll({ top: 200, left: 0 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  describe("focus-retention", () => {
    it("keeps the active row and column in the window after scrolling far away", () => {
      const grid = createGrid(base);
      grid.setActive({ row: 3, col: 2 });
      grid.setScroll({ top: 50_000 * 32, left: 40 * 120 });

      const rows = indices(grid.getVirtualRows());
      expect(rows[0]).toBe(3);
      expect(rows[1]).toBe(49_998);
      expect(indices(grid.getVirtualColumns())).toContain(2);
    });

    it("keeps it when focus is below the window too", () => {
      const grid = createGrid(base);
      grid.setActive({ row: 90_000, col: 0 });
      expect(indices(grid.getVirtualRows()).at(-1)).toBe(90_000);
    });

    it("does not duplicate a row that is already in the window", () => {
      const grid = createGrid(base);
      grid.setActive({ row: 5, col: 0 });
      const rows = indices(grid.getVirtualRows());
      expect(new Set(rows).size).toBe(rows.length);
    });
  });

  describe("keyboard", () => {
    it("moves the active cell and collapses the selection to it", () => {
      const grid = createGrid(base);
      grid.handleKey({ key: "ArrowDown" });
      grid.handleKey({ key: "ArrowRight" });
      expect(grid.getState().active).toEqual({ row: 1, col: 1 });
      expect(grid.getState().selection).toEqual([
        { anchor: { row: 1, col: 1 }, focus: { row: 1, col: 1 } },
      ]);
    });

    it("extends the selection while the active cell stays put", () => {
      const grid = createGrid(base);
      grid.handleKey({ key: "ArrowDown", shiftKey: true });
      grid.handleKey({ key: "ArrowDown", shiftKey: true });
      grid.handleKey({ key: "ArrowRight", shiftKey: true });
      const { active, selection } = grid.getState();
      expect(active).toEqual({ row: 0, col: 0 });
      expect(selection).toEqual([
        { anchor: { row: 0, col: 0 }, focus: { row: 2, col: 1 } },
      ]);
    });

    it("pages by however many rows fit in the body", () => {
      const grid = createGrid(base);
      grid.handleKey({ key: "PageDown" });
      expect(grid.getState().active.row).toBe(18);
    });

    it("Shift+Space widens the current range to whole rows", () => {
      const grid = createGrid(base);
      grid.handleKey({ key: "ArrowDown", shiftKey: true });
      grid.handleKey({ key: " ", shiftKey: true });
      expect(grid.getState().selection).toEqual([
        { anchor: { row: 0, col: 0 }, focus: { row: 1, col: 49 } },
      ]);
    });

    it("tracks edit mode", () => {
      const grid = createGrid({ ...base, isCellEditable: () => true });
      expect(grid.handleKey({ key: "Enter" })).toEqual({ type: "edit-start" });
      expect(grid.getState().editing).toBe(true);
      grid.handleKey({ key: "Tab" });
      expect(grid.getState()).toMatchObject({
        editing: false,
        active: { row: 0, col: 1 },
      });
    });
  });

  describe("pointer selection", () => {
    it("Shift extends and Ctrl adds a disjoint range", () => {
      const grid = createGrid(base);
      grid.selectFromPointer({ row: 1, col: 1 }, {});
      grid.selectFromPointer({ row: 3, col: 3 }, { shift: true });
      grid.selectFromPointer({ row: 10, col: 0 }, { mod: true });
      const { active, selection } = grid.getState();
      expect(active).toEqual({ row: 10, col: 0 });
      expect(selection).toHaveLength(2);
    });
  });

  describe("measured rows", () => {
    it("returns a compensation for rows above the viewport", () => {
      const grid = createGrid({ ...base, measureRows: true, rowHeight: 40 });
      grid.setScroll({ top: 4000, left: 0 });
      expect(grid.measureRow(5, 100)).toBe(60);
      expect(grid.measureRow(5, 100)).toBe(0);
      expect(grid.measureRow(500, 100)).toBe(0);
    });

    it("ignores measurements in fixed-height mode", () => {
      const grid = createGrid(base);
      expect(grid.measureRow(0, 500)).toBe(0);
      expect(grid.getVirtualRows()[0]?.size).toBe(32);
    });
  });

  describe("count-truthfulness", () => {
    it("follows row count changes and pulls the active cell back into range", () => {
      const grid = createGrid(base);
      grid.setActive({ row: 99_000, col: 49 });
      grid.setOptions({ ...base, rowCount: 10, columnCount: 3 });
      expect(grid.getState().active).toEqual({ row: 9, col: 2 });
      expect(grid.getContentSize().height).toBe(10 * 32 + 32);
      expect(indices(grid.getVirtualRows())).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
      ]);
    });
  });

  describe("scrolling into view", () => {
    it("scrolls down just enough to show a row below the viewport", () => {
      const grid = createGrid(base);
      expect(grid.getScrollToCell({ row: 100, col: 0 })).toEqual({
        top: 101 * 32 - 600,
        left: 0,
      });
    });

    it("scrolls up to a row above the viewport", () => {
      const grid = createGrid(base);
      grid.setScroll({ top: 10_000, left: 0 });
      expect(grid.getScrollToCell({ row: 10, col: 0 })).toEqual({
        top: 320,
        left: 0,
      });
    });

    it("returns null when the cell is already visible", () => {
      expect(createGrid(base).getScrollToCell({ row: 3, col: 2 })).toBeNull();
    });
  });

  describe("editing", () => {
    it("only starts in editable body cells", () => {
      const grid = createGrid({
        ...base,
        isCellEditable: ({ col }) => col === 1,
      });
      expect(grid.handleKey({ key: "Enter" })).toBeNull();
      grid.setEditing(true);
      expect(grid.getState().editing).toBe(false);
      grid.setActive({ row: 0, col: 1 });
      expect(grid.handleKey({ key: "F2" })).toEqual({ type: "edit-start" });
      grid.handleKey({ key: "Escape" });
      grid.setActive({ row: -1, col: 1 });
      expect(grid.handleKey({ key: "Enter" })).toBeNull();
    });
  });

  describe("pinned columns", () => {
    // 10 of 50 columns fit; two are pinned to each side, so 6 scroll.
    const pinned = {
      ...base,
      overscanColumns: 0,
      pinnedStart: 2,
      pinnedEnd: 2,
    };

    it("always renders them, with the unpinned window in between", () => {
      const grid = createGrid(pinned);
      expect(indices(grid.getVirtualColumns())).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 48, 49,
      ]);
      grid.setScroll({ top: 0, left: 1200 });
      expect(indices(grid.getVirtualColumns())).toEqual([
        0, 1, 12, 13, 14, 15, 16, 17, 48, 49,
      ]);
    });

    it("gives gaps that add up to the full width, none on the end pins", () => {
      const grid = createGrid(pinned);
      grid.setActive({ row: 0, col: 40 });
      grid.setScroll({ top: 0, left: 1200 });
      const items = grid.getVirtualColumns();
      const width = items.reduce(
        (sum, c) => sum + c.gapBefore + c.size + c.gapAfter,
        0,
      );
      expect(width).toBe(50 * 120);
      expect(indices(items)).toContain(40);
      expect(
        items.filter((c) => c.pin === "end").map((c) => c.gapBefore),
      ).toEqual([0, 0]);
      expect(items.filter((c) => c.pin).map((c) => c.inset)).toEqual([
        0, 120, 120, 0,
      ]);
    });

    it("scrolls a cell clear of the pinned columns, and never for a pinned one", () => {
      const grid = createGrid(pinned);
      grid.setScroll({ top: 0, left: 1200 });
      expect(grid.getScrollToCell({ row: 0, col: 11 })?.left).toBe(1080);
      expect(grid.getScrollToCell({ row: 0, col: 18 })?.left).toBe(1320);
      expect(grid.getScrollToCell({ row: 0, col: 0 })).toBeNull();
      expect(grid.getScrollToCell({ row: 0, col: 49 })).toBeNull();
    });

    it("copes with every column pinned and with pins wider than the viewport", () => {
      const all = createGrid({ ...base, columnCount: 3, pinnedStart: 3 });
      expect(indices(all.getVirtualColumns())).toEqual([0, 1, 2]);
      const narrow = createGrid({
        ...pinned,
        initialViewport: { width: 200, height: 600 },
      });
      expect(indices(narrow.getVirtualColumns())).toEqual([0, 1, 2, 48, 49]);
    });
  });

  describe("rearranging columns", () => {
    const ids = { ...base, columnCount: 3, columnIds: ["a", "b", "c"] };

    it("keeps the active cell on its column and drops stale ranges", () => {
      const grid = createGrid(ids);
      grid.selectFromPointer({ row: 4, col: 0 }, {});
      grid.setOptions({ ...ids, columnIds: ["b", "c", "a"] });
      expect(grid.getState()).toMatchObject({
        active: { row: 4, col: 2 },
        selection: [],
      });
    });

    it("leaves state alone when only widths change", () => {
      const grid = createGrid(ids);
      grid.selectFromPointer({ row: 4, col: 0 }, {});
      const before = grid.getState();
      grid.setOptions({ ...ids, columnIds: ["a", "b", "c"], columnWidth: 80 });
      expect(grid.getState()).toBe(before);
    });

    it("resize-during-scroll: a resize does not touch row geometry", () => {
      const measured = { ...ids, measureRows: true };
      const grid = createGrid(measured);
      grid.measureRow(2, 90);
      grid.setScroll({ top: 4000, left: 0 });
      const rows = grid.getVirtualRows();
      const { height } = grid.getContentSize();
      grid.setOptions({ ...measured, columnWidth: 300 });
      expect(grid.getVirtualRows()).toBe(rows);
      expect(grid.getContentSize()).toEqual({ width: 900, height });
    });
  });

  describe("row order", () => {
    it("moves measured heights with their rows, through a filter and back", () => {
      const options = { ...base, rowCount: 4, measureRows: true };
      const grid = createGrid(options);
      grid.measureRow(1, 100);
      const sizes = () => grid.getVirtualRows().map((row) => row.size);

      grid.setOptions({ ...options, rowOrder: Int32Array.of(3, 2, 1, 0) });
      expect(sizes()).toEqual([32, 32, 100, 32]);
      grid.setOptions({
        ...options,
        rowCount: 2,
        rowOrder: Int32Array.of(3, 0),
      });
      expect(sizes()).toEqual([32, 32]);
      grid.setOptions(options);
      expect(sizes()).toEqual([32, 100, 32, 32]);
    });

    it("clears the selection and any open edit", () => {
      const options = { ...base, isCellEditable: () => true };
      const grid = createGrid(options);
      grid.selectFromPointer({ row: 1, col: 1 }, {});
      grid.setEditing(true);
      grid.setOptions({
        ...options,
        rowCount: 2,
        rowOrder: Int32Array.of(5, 6),
      });
      expect(grid.getState()).toEqual({
        active: { row: 1, col: 1 },
        selection: [],
        editing: false,
      });
    });
  });

  it("drops a selection that reaches past the new row count", () => {
    const grid = createGrid(base);
    grid.handleKey({ key: "a", ctrlKey: true });
    grid.setOptions({ ...base, rowCount: 10 });
    expect(grid.getState().selection).toEqual([]);
  });

  it("swaps the horizontal arrows in RTL", () => {
    const grid = createGrid({ ...base, direction: "rtl" });
    grid.handleKey({ key: "ArrowLeft" });
    grid.handleKey({ key: "ArrowLeft", shiftKey: true });
    expect(grid.getState().active.col).toBe(1);
    expect(grid.getState().selection[0]?.focus.col).toBe(2);
    grid.handleKey({ key: "ArrowRight" });
    expect(grid.getState().active.col).toBe(0);
  });

  describe("scaled scrolling", () => {
    it("clamps the scroll size and still reaches the last row", () => {
      const grid = createGrid({
        ...base,
        rowCount: 1_000_000,
        rowHeight: 40,
        maxScrollSize: 10_000_000,
      });
      expect(grid.getContentSize().height).toBe(10_000_000 + 32);
      grid.setScroll({ top: 10_000_000 - 600, left: 0 });
      expect(grid.getVirtualRows().at(-1)?.index).toBe(999_999);
      for (const row of grid.getVirtualRows())
        expect(row.start + row.size).toBeLessThanOrEqual(10_000_000);
    });
  });
});

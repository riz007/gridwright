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
      const grid = createGrid(base);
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

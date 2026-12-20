import { describe, expect, it } from "vitest";
import type { CellAddress } from "../types";
import {
  resolve,
  type GridBounds,
  type KeyInput,
  type NavigationState,
} from "./resolve";

const bounds: GridBounds = { rowCount: 100, colCount: 10, pageSize: 20 };

const at = (
  row: number,
  col: number,
  extent?: CellAddress,
): NavigationState => ({
  active: { row, col },
  extent: extent ?? { row, col },
  editing: false,
});

const press = (
  state: NavigationState,
  key: string,
  mods: Omit<KeyInput, "key"> = {},
) => resolve(state, { key, ...mods }, bounds);

describe("resolve: movement", () => {
  it.each([
    ["ArrowDown", { row: 6, col: 3 }],
    ["ArrowUp", { row: 4, col: 3 }],
    ["ArrowLeft", { row: 5, col: 2 }],
    ["ArrowRight", { row: 5, col: 4 }],
    ["Home", { row: 5, col: 0 }],
    ["End", { row: 5, col: 9 }],
    ["PageDown", { row: 25, col: 3 }],
    ["PageUp", { row: 0, col: 3 }],
  ])("%s", (key, to) => {
    expect(press(at(5, 3), key)).toEqual({ type: "move", to });
  });

  it("Ctrl+Home goes to the first header cell, Ctrl+End to the last body cell", () => {
    expect(press(at(50, 5), "Home", { ctrlKey: true })).toEqual({
      type: "move",
      to: { row: -1, col: 0 },
    });
    expect(press(at(50, 5), "End", { ctrlKey: true })).toEqual({
      type: "move",
      to: { row: 99, col: 9 },
    });
  });

  it("treats Cmd like Ctrl", () => {
    expect(press(at(50, 5), "End", { metaKey: true })).toEqual({
      type: "move",
      to: { row: 99, col: 9 },
    });
  });

  it("clamps at the edges instead of wrapping", () => {
    expect(press(at(99, 9), "ArrowDown")).toEqual({
      type: "move",
      to: { row: 99, col: 9 },
    });
    expect(press(at(99, 9), "ArrowRight")).toEqual({
      type: "move",
      to: { row: 99, col: 9 },
    });
    expect(press(at(0, 0), "ArrowLeft")).toEqual({
      type: "move",
      to: { row: 0, col: 0 },
    });
    expect(press(at(95, 0), "PageDown")).toEqual({
      type: "move",
      to: { row: 99, col: 0 },
    });
  });

  it("moves from the first body row up into the header and back", () => {
    expect(press(at(0, 2), "ArrowUp")).toEqual({
      type: "move",
      to: { row: -1, col: 2 },
    });
    expect(press(at(-1, 2), "ArrowUp")).toEqual({
      type: "move",
      to: { row: -1, col: 2 },
    });
    expect(press(at(-1, 2), "ArrowDown")).toEqual({
      type: "move",
      to: { row: 0, col: 2 },
    });
  });

  it("pages within the body without spilling into the header", () => {
    expect(press(at(3, 0), "PageUp")).toEqual({
      type: "move",
      to: { row: 0, col: 0 },
    });
    expect(press(at(0, 0), "PageUp")).toEqual({
      type: "move",
      to: { row: 0, col: 0 },
    });
  });

  it("respects multi-row headers", () => {
    const threeHeaderRows = { ...bounds, headerRowCount: 3 };
    expect(resolve(at(-1, 0), { key: "PageUp" }, threeHeaderRows)).toEqual({
      type: "move",
      to: { row: -3, col: 0 },
    });
    expect(
      resolve(at(5, 5), { key: "Home", ctrlKey: true }, threeHeaderRows),
    ).toEqual({
      type: "move",
      to: { row: -3, col: 0 },
    });
  });

  it("leaves Tab, Alt combinations and unknown keys alone", () => {
    expect(press(at(5, 3), "Tab")).toBeNull();
    expect(press(at(5, 3), "ArrowDown", { altKey: true })).toBeNull();
    expect(press(at(5, 3), "x")).toBeNull();
  });

  it("does nothing in a grid with no columns", () => {
    expect(
      resolve(at(0, 0), { key: "ArrowDown" }, { ...bounds, colCount: 0 }),
    ).toBeNull();
  });
});

describe("resolve: selection", () => {
  it("Shift+arrows move the extent, not the active cell", () => {
    expect(
      press(at(5, 3, { row: 7, col: 3 }), "ArrowDown", { shiftKey: true }),
    ).toEqual({
      type: "extend",
      to: { row: 8, col: 3 },
    });
  });

  it("Shift+Home/End extend along the extent row", () => {
    const state = at(5, 3, { row: 8, col: 4 });
    expect(press(state, "Home", { shiftKey: true })).toEqual({
      type: "extend",
      to: { row: 8, col: 0 },
    });
    expect(press(state, "End", { shiftKey: true })).toEqual({
      type: "extend",
      to: { row: 8, col: 9 },
    });
  });

  it("Ctrl+Shift+Home/End extend to the grid corners, never into the header", () => {
    expect(press(at(5, 3), "Home", { ctrlKey: true, shiftKey: true })).toEqual({
      type: "extend",
      to: { row: 0, col: 0 },
    });
    expect(press(at(5, 3), "End", { ctrlKey: true, shiftKey: true })).toEqual({
      type: "extend",
      to: { row: 99, col: 9 },
    });
    expect(press(at(0, 3), "ArrowUp", { shiftKey: true })).toEqual({
      type: "extend",
      to: { row: 0, col: 3 },
    });
  });

  it("does not extend selections from a header cell", () => {
    expect(press(at(-1, 3), "ArrowDown", { shiftKey: true })).toBeNull();
    expect(press(at(-1, 3), " ", { shiftKey: true })).toBeNull();
  });

  it("maps Ctrl+A, Ctrl+Space and Shift+Space", () => {
    expect(press(at(5, 3), "a", { ctrlKey: true })).toEqual({
      type: "select-all",
    });
    expect(press(at(5, 3), " ", { ctrlKey: true })).toEqual({
      type: "select-column",
    });
    expect(press(at(5, 3), " ", { shiftKey: true })).toEqual({
      type: "select-row",
    });
    expect(press(at(5, 3), " ")).toBeNull();
  });

  it("leaves clipboard shortcuts to the native copy/cut/paste events", () => {
    for (const key of ["c", "x", "v"])
      expect(press(at(5, 3), key, { ctrlKey: true })).toBeNull();
  });
});

describe("resolve: editing", () => {
  const editing = (row: number, col: number): NavigationState => ({
    ...at(row, col),
    editing: true,
  });

  it("Enter and F2 start editing body cells only", () => {
    expect(press(at(5, 3), "Enter")).toEqual({ type: "edit-start" });
    expect(press(at(5, 3), "F2")).toEqual({ type: "edit-start" });
    expect(press(at(-1, 3), "Enter")).toBeNull();
  });

  it("Escape cancels", () => {
    expect(press(editing(5, 3), "Escape")).toEqual({ type: "edit-cancel" });
  });

  it("Enter commits and moves down, Shift+Enter up", () => {
    expect(press(editing(5, 3), "Enter")).toEqual({
      type: "edit-commit",
      to: { row: 6, col: 3 },
    });
    expect(press(editing(5, 3), "Enter", { shiftKey: true })).toEqual({
      type: "edit-commit",
      to: { row: 4, col: 3 },
    });
    expect(press(editing(99, 3), "Enter")).toEqual({
      type: "edit-commit",
      to: { row: 99, col: 3 },
    });
  });

  it("Tab commits and moves right, Shift+Tab left", () => {
    expect(press(editing(5, 3), "Tab")).toEqual({
      type: "edit-commit",
      to: { row: 5, col: 4 },
    });
    expect(press(editing(5, 3), "Tab", { shiftKey: true })).toEqual({
      type: "edit-commit",
      to: { row: 5, col: 2 },
    });
  });

  it("lets every other key reach the editor", () => {
    for (const key of ["ArrowDown", "Home", "a", " ", "F2"])
      expect(press(editing(5, 3), key)).toBeNull();
  });
});

describe("resolve: Ctrl+arrow data edges", () => {
  // Column 0 of a sheet:  rows 0-4 filled, 5-9 empty, 10-12 filled, rest empty.
  const filled = new Set([0, 1, 2, 3, 4, 10, 11, 12]);
  const isEmpty = (c: CellAddress) => c.col !== 0 || !filled.has(c.row);
  const jump = (row: number, key = "ArrowDown", shiftKey = false) =>
    resolve(at(row, 0), { key, ctrlKey: true, shiftKey }, bounds, { isEmpty });

  it("runs to the end of a filled block", () => {
    expect(jump(0)).toEqual({ type: "move", to: { row: 4, col: 0 } });
    expect(jump(2)).toEqual({ type: "move", to: { row: 4, col: 0 } });
  });

  it("from the end of a block, skips the gap to the next block", () => {
    expect(jump(4)).toEqual({ type: "move", to: { row: 10, col: 0 } });
  });

  it("from an empty cell, finds the next filled one", () => {
    expect(jump(6)).toEqual({ type: "move", to: { row: 10, col: 0 } });
  });

  it("stops at the grid edge when nothing else is filled", () => {
    expect(jump(12)).toEqual({ type: "move", to: { row: 99, col: 0 } });
    expect(jump(0, "ArrowUp")).toEqual({
      type: "move",
      to: { row: 0, col: 0 },
    });
  });

  it("works backwards", () => {
    expect(jump(10, "ArrowUp")).toEqual({
      type: "move",
      to: { row: 4, col: 0 },
    });
    expect(jump(50, "ArrowUp")).toEqual({
      type: "move",
      to: { row: 12, col: 0 },
    });
  });

  it("extends with Shift", () => {
    expect(jump(0, "ArrowDown", true)).toEqual({
      type: "extend",
      to: { row: 4, col: 0 },
    });
  });

  it("falls back to the grid edge without an emptiness check", () => {
    expect(press(at(5, 3), "ArrowDown", { ctrlKey: true })).toEqual({
      type: "move",
      to: { row: 99, col: 3 },
    });
    expect(press(at(5, 3), "ArrowLeft", { ctrlKey: true })).toEqual({
      type: "move",
      to: { row: 5, col: 0 },
    });
  });
});

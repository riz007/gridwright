import { describe, expect, it } from "vitest";
import {
  layoutColumns,
  moveColumn,
  pinColumn,
  resizeColumn,
  setColumnHidden,
  type ColumnDef,
} from "./columns";

const columns: readonly ColumnDef[] = [
  { id: "a", width: 100 },
  { id: "b", width: 110, pin: "end" },
  { id: "c", width: 120 },
  { id: "d", width: 130, pin: "start" },
  { id: "e", width: 140 },
];
const visibleIds = (list: readonly ColumnDef[]) =>
  layoutColumns(list).visible.map((column) => column.id);

describe("layoutColumns", () => {
  it("puts pinned columns at their edges and keeps the order otherwise", () => {
    const { visible, layout } = layoutColumns(columns);
    expect(visible.map((c) => c.id)).toEqual(["d", "a", "c", "e", "b"]);
    expect(layout).toMatchObject({
      columnCount: 5,
      columnIds: ["d", "a", "c", "e", "b"],
      pinnedStart: 1,
      pinnedEnd: 1,
    });
    expect(layout.columnWidth(0)).toBe(130);
    expect(layout.columnWidth(4)).toBe(110);
  });

  it("drops hidden columns, pinned or not", () => {
    const hidden = setColumnHidden(
      setColumnHidden(columns, "b", true),
      "c",
      true,
    );
    expect(visibleIds(hidden)).toEqual(["d", "a", "e"]);
    expect(layoutColumns(hidden).layout.pinnedEnd).toBe(0);
  });
});

describe("moveColumn", () => {
  it("moves in both directions", () => {
    expect(visibleIds(moveColumn(columns, "a", 3))).toEqual([
      "d",
      "c",
      "e",
      "a",
      "b",
    ]);
    expect(visibleIds(moveColumn(columns, "e", 1))).toEqual([
      "d",
      "e",
      "a",
      "c",
      "b",
    ]);
  });

  it("stops at the edge of the column's pin group", () => {
    expect(visibleIds(moveColumn(columns, "e", 0))[1]).toBe("e");
    expect(visibleIds(moveColumn(columns, "a", 99))[3]).toBe("a");
    expect(moveColumn(columns, "d", 3)).toBe(columns);
  });

  it("steps over hidden columns", () => {
    const hidden = setColumnHidden(columns, "c", true);
    expect(visibleIds(moveColumn(hidden, "a", 2))).toEqual([
      "d",
      "e",
      "a",
      "b",
    ]);
  });
});

describe("resizeColumn", () => {
  it("clamps to the column's limits", () => {
    const list = [{ id: "a", width: 100, minWidth: 80, maxWidth: 200 }];
    expect(resizeColumn(list, "a", 10)[0]!.width).toBe(80);
    expect(resizeColumn(list, "a", 999)[0]!.width).toBe(200);
    expect(resizeColumn(columns, "a", -5)[0]!.width).toBe(40);
  });
});

it("returns the same array when an update changes nothing", () => {
  expect(resizeColumn(columns, "a", 100)).toBe(columns);
  expect(pinColumn(columns, "d", "start")).toBe(columns);
  expect(setColumnHidden(columns, "a", false)).toBe(columns);
  expect(resizeColumn(columns, "missing", 10)).toBe(columns);
});

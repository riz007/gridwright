import { describe, expect, it } from "vitest";
import { createFixedGeometry } from "./fixed";

describe("createFixedGeometry", () => {
  const geometry = () => createFixedGeometry(100_000, 32);

  it("maps offsets to indices arithmetically", () => {
    const g = geometry();
    expect(g.getTotalSize()).toBe(3_200_000);
    expect(g.getIndexForOffset(0)).toBe(0);
    expect(g.getIndexForOffset(31.9)).toBe(0);
    expect(g.getIndexForOffset(32)).toBe(1);
    expect(g.getIndexForOffset(-50)).toBe(0);
    expect(g.getIndexForOffset(1e12)).toBe(99_999);
    expect(g.getOffsetForIndex(10)).toBe(320);
  });

  it("returns the visible window with overscan", () => {
    const g = geometry();
    // 0..600px covers rows 0-18 (row 18 starts at 576).
    expect(g.getRange(0, 600, 0)).toEqual({ start: 0, end: 19 });
    expect(g.getRange(0, 600, 3)).toEqual({ start: 0, end: 22 });
    // Row 2 is partly visible at the top.
    expect(g.getRange(70, 600, 0)).toEqual({ start: 2, end: 21 });
    expect(g.getRange(70, 600, 5)).toEqual({ start: 0, end: 26 });
  });

  it("does not include a row that starts exactly at the bottom edge", () => {
    expect(createFixedGeometry(100, 50).getRange(0, 100, 0)).toEqual({
      start: 0,
      end: 2,
    });
  });

  it("clamps the window at the end of the data", () => {
    expect(createFixedGeometry(10, 32).getRange(10_000, 600, 2)).toEqual({
      start: 7,
      end: 10,
    });
  });

  it("is empty with no rows or no viewport", () => {
    expect(createFixedGeometry(0, 32).getRange(0, 600, 4)).toEqual({
      start: 0,
      end: 0,
    });
    expect(geometry().getRange(0, 0, 4)).toEqual({ start: 0, end: 0 });
  });

  it("ignores measurements", () => {
    const g = geometry();
    expect(g.setMeasuredSize(5, 100, 1000)).toEqual({ scrollCompensation: 0 });
    expect(g.getSize(5)).toBe(32);
  });

  it("rejects a non-positive size", () => {
    expect(() => createFixedGeometry(10, 0)).toThrow(RangeError);
  });
});

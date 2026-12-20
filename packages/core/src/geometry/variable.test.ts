import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createVariableGeometry } from "./variable";

describe("createVariableGeometry", () => {
  it("starts every item at its estimate", () => {
    const g = createVariableGeometry(4, (i) => (i + 1) * 10);
    expect(g.getTotalSize()).toBe(100);
    expect(g.getOffsetForIndex(2)).toBe(30);
    expect(g.getIndexForOffset(29)).toBe(1);
    expect(g.getIndexForOffset(30)).toBe(2);
  });

  it("agrees with a naive layout across random size distributions", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 400 }), {
          minLength: 1,
          maxLength: 500,
        }),
        fc.nat(),
        fc.integer({ min: 1, max: 2000 }),
        (sizes, rawScroll, viewport) => {
          const g = createVariableGeometry(sizes.length, 40);
          sizes.forEach((size, i) => g.setMeasuredSize(i, size, 0));

          const starts: number[] = [];
          let total = 0;
          for (const size of sizes) {
            starts.push(total);
            total += size;
          }
          const scroll = rawScroll % (total + 1);
          const expectedFirst = Math.max(
            0,
            starts.findLastIndex((s) => s <= scroll),
          );
          const expectedEnd = Math.max(
            expectedFirst + 1,
            starts.filter((s) => s < scroll + viewport).length,
          );

          expect(g.getTotalSize()).toBe(total);
          expect(g.getRange(scroll, viewport, 0)).toEqual({
            start: expectedFirst,
            end: expectedEnd,
          });
        },
      ),
      { numRuns: 500 },
    );
  });

  describe("scroll-compensation", () => {
    it("returns the delta when a row above the scroll position is measured", () => {
      const g = createVariableGeometry(1000, 50);
      // Scrolled to row 100. Row 10 turns out to be 30px taller than estimated.
      const scrollTop = 5000;
      const rowAtTopBefore = g.getIndexForOffset(scrollTop);
      const { scrollCompensation } = g.setMeasuredSize(10, 80, scrollTop);
      expect(scrollCompensation).toBe(30);
      // Applying the compensation keeps the same row at the top of the viewport.
      expect(g.getIndexForOffset(scrollTop + scrollCompensation)).toBe(
        rowAtTopBefore,
      );
      expect(g.getOffsetForIndex(rowAtTopBefore)).toBe(
        scrollTop + scrollCompensation,
      );
    });

    it("also compensates when the measured row straddles the top edge", () => {
      const g = createVariableGeometry(100, 50);
      expect(g.setMeasuredSize(4, 20, 210).scrollCompensation).toBe(-30);
    });

    it("does not compensate for rows in or below the viewport", () => {
      const g = createVariableGeometry(1000, 50);
      expect(g.setMeasuredSize(100, 80, 5000).scrollCompensation).toBe(0);
      expect(g.setMeasuredSize(500, 10, 5000).scrollCompensation).toBe(0);
    });
  });

  it("keeps measured sizes when the count grows and drops them when it shrinks", () => {
    const g = createVariableGeometry(3, 10);
    g.setMeasuredSize(1, 99, 0);
    g.setCount(5);
    expect(g.getSize(1)).toBe(99);
    expect(g.getTotalSize()).toBe(10 + 99 + 10 + 10 + 10);
    g.setCount(1);
    expect(g.getTotalSize()).toBe(10);
  });

  it("ignores measurements outside the data", () => {
    const g = createVariableGeometry(3, 10);
    expect(g.setMeasuredSize(5, 100, 0).scrollCompensation).toBe(0);
    expect(g.getTotalSize()).toBe(30);
  });
});

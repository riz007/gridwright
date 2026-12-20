import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { CellRange } from "../types";
import {
  addRange,
  contains,
  countCells,
  extendTo,
  isRowSelected,
  selectAll,
  selectCell,
  selectColumns,
  selectRows,
  toRect,
} from "./selection";

describe("selection", () => {
  it("extends the current range from its anchor", () => {
    const sel = extendTo(selectCell({ row: 5, col: 5 }), { row: 2, col: 8 });
    expect(toRect(sel[0]!)).toEqual({ top: 2, bottom: 5, left: 5, right: 8 });
    expect(contains(sel, { row: 3, col: 6 })).toBe(true);
    expect(contains(sel, { row: 6, col: 6 })).toBe(false);
  });

  it("extending an empty selection starts one", () => {
    expect(extendTo([], { row: 1, col: 1 })).toEqual(
      selectCell({ row: 1, col: 1 }),
    );
  });

  it("keeps earlier ranges when adding and only extends the last one", () => {
    let sel = selectCell({ row: 0, col: 0 });
    sel = addRange(sel, { row: 10, col: 10 });
    sel = extendTo(sel, { row: 12, col: 12 });
    expect(sel).toHaveLength(2);
    expect(toRect(sel[0]!)).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
    expect(countCells(sel)).toBe(1 + 9);
  });

  it("selects whole rows, columns and everything", () => {
    expect(isRowSelected(selectRows(3, 4, 10), 4, 10)).toBe(true);
    expect(isRowSelected(selectRows(3, 4, 10), 5, 10)).toBe(false);
    expect(contains(selectColumns(2, 2, 100), { row: 99, col: 2 })).toBe(true);
    expect(countCells(selectAll(100_000, 50))).toBe(5_000_000);
    expect(selectAll(0, 50)).toEqual([]);
  });

  it("counts overlapping ranges once", () => {
    const range = (a: [number, number], b: [number, number]): CellRange => ({
      anchor: { row: a[0], col: a[1] },
      focus: { row: b[0], col: b[1] },
    });
    const cells = fc.tuple(
      fc.integer({ min: 0, max: 12 }),
      fc.integer({ min: 0, max: 12 }),
    );
    fc.assert(
      fc.property(
        fc.array(
          fc.tuple(cells, cells).map(([a, b]) => range(a, b)),
          { maxLength: 6 },
        ),
        (sel) => {
          let brute = 0;
          for (let row = 0; row <= 12; row++) {
            for (let col = 0; col <= 12; col++)
              if (contains(sel, { row, col })) brute++;
          }
          expect(countCells(sel)).toBe(brute);
        },
      ),
    );
  });
});

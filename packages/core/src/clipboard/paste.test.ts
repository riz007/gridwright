import { describe, expect, it } from "vitest";
import type { CellChange, CellRect } from "../types";
import { resolvePaste } from "./paste";

const bounds = { rowCount: 100, colCount: 10 };
const rect = (
  top: number,
  left: number,
  bottom = top,
  right = left,
): CellRect => ({ top, left, bottom, right });
const asGrid = (changes: CellChange[]) =>
  changes.map((c) => `${c.row},${c.col}=${c.value}`);

const block = [
  ["a", "b"],
  ["c", "d"],
];

describe("resolvePaste", () => {
  it("expands down and right from a single cell", () => {
    expect(asGrid(resolvePaste(block, rect(5, 5), bounds))).toEqual([
      "5,5=a",
      "5,6=b",
      "6,5=c",
      "6,6=d",
    ]);
  });

  it("spills past a target smaller than the block", () => {
    expect(resolvePaste(block, rect(0, 0, 0, 1), bounds)).toHaveLength(4);
  });

  it("tiles into a target that is an exact multiple", () => {
    expect(asGrid(resolvePaste(block, rect(0, 0, 3, 3), bounds))).toEqual([
      "0,0=a",
      "0,1=b",
      "0,2=a",
      "0,3=b",
      "1,0=c",
      "1,1=d",
      "1,2=c",
      "1,3=d",
      "2,0=a",
      "2,1=b",
      "2,2=a",
      "2,3=b",
      "3,0=c",
      "3,1=d",
      "3,2=c",
      "3,3=d",
    ]);
  });

  it("pastes once into a larger target that is not a multiple", () => {
    expect(resolvePaste(block, rect(0, 0, 2, 2), bounds)).toHaveLength(4);
  });

  it("fills a whole column from a single value", () => {
    expect(asGrid(resolvePaste([["x"]], rect(0, 2, 2, 2), bounds))).toEqual([
      "0,2=x",
      "1,2=x",
      "2,2=x",
    ]);
  });

  it("clips at the edge of the grid", () => {
    expect(asGrid(resolvePaste(block, rect(99, 9), bounds))).toEqual([
      "99,9=a",
    ]);
  });

  it("pads ragged rows with empty strings", () => {
    expect(
      asGrid(resolvePaste([["a", "b"], ["c"]], rect(0, 0), bounds)),
    ).toEqual(["0,0=a", "0,1=b", "1,0=c", "1,1="]);
  });

  it("does nothing with an empty payload", () => {
    expect(resolvePaste([], rect(0, 0), bounds)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { copySelection } from "./copy";

const value = (row: number, col: number) => `r${row}c${col}`;

describe("copySelection", () => {
  it("copies the rectangle regardless of drag direction", () => {
    const payload = copySelection(
      [{ anchor: { row: 2, col: 1 }, focus: { row: 1, col: 0 } }],
      value,
    );
    expect(payload?.text).toBe("r1c0\tr1c1\r\nr2c0\tr2c1");
    expect(payload?.truncated).toBe(false);
  });

  it("copies only the first range of a disjoint selection and says so", () => {
    const payload = copySelection(
      [
        { anchor: { row: 0, col: 0 }, focus: { row: 0, col: 0 } },
        { anchor: { row: 5, col: 5 }, focus: { row: 6, col: 6 } },
      ],
      value,
    );
    expect(payload?.text).toBe("r0c0");
    expect(payload?.truncated).toBe(true);
  });

  it("returns null for an empty selection", () => {
    expect(copySelection([], value)).toBeNull();
  });
});

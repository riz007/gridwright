import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRowOrder, toggleSort, type SortValue } from "./order";

const sortBy = (values: SortValue[], direction: "asc" | "desc" = "asc") =>
  Array.from(
    createRowOrder({
      rowCount: values.length,
      sort: [{ column: "v", direction }],
      getSortValue: (row) => values[row],
    })!,
    (row) => values[row],
  );

describe("createRowOrder", () => {
  it("is null when the data is shown as is", () => {
    expect(createRowOrder({ rowCount: 5 })).toBeNull();
  });

  it("filters without sorting", () => {
    const order = createRowOrder({ rowCount: 6, filter: (r) => r % 2 === 1 });
    expect([...order!]).toEqual([1, 3, 5]);
  });

  it("sorts what the filter kept", () => {
    const values = [5, 1, 4, 2, 3];
    const order = createRowOrder({
      rowCount: 5,
      filter: (row) => values[row]! > 2,
      sort: [{ column: "v", direction: "asc" }],
      getSortValue: (row) => values[row],
    });
    expect([...order!]).toEqual([4, 2, 0]);
  });

  it("puts blanks last in both directions", () => {
    expect(sortBy([null, 2, Number.NaN, 1])).toEqual([1, 2, null, Number.NaN]);
    expect(sortBy([null, 2, undefined, 1], "desc")).toEqual([
      2,
      1,
      null,
      undefined,
    ]);
    expect(sortBy(["", "b", "a"], "desc")).toEqual(["b", "a", ""]);
  });

  it("orders digits inside text by value", () => {
    expect(sortBy(["item 10", "item 9", "item 1"])).toEqual([
      "item 1",
      "item 9",
      "item 10",
    ]);
  });

  it("sorts dates, and mixed columns as text", () => {
    const [jan, feb] = [new Date("2026-01-01"), new Date("2026-02-01")];
    expect(sortBy([feb, jan])).toEqual([jan, feb]);
    expect(sortBy([10, "n/a", 9])).toEqual([9, 10, "n/a"]);
  });

  it("breaks ties with the next key", () => {
    const data = [
      { city: "Oslo", age: 40 },
      { city: "Lima", age: 30 },
      { city: "Oslo", age: 20 },
    ];
    const order = createRowOrder({
      rowCount: 3,
      sort: [
        { column: "city", direction: "asc" },
        { column: "age", direction: "asc" },
      ],
      getSortValue: (row, column) => data[row]![column as "city" | "age"],
    });
    expect([...order!]).toEqual([1, 2, 0]);
  });

  it("matches a stable reference sort", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 20 })), (values) => {
        const order = createRowOrder({
          rowCount: values.length,
          sort: [{ column: "v", direction: "desc" }],
          getSortValue: (row) => values[row],
        });
        const expected = values
          .map((value, row) => ({ value, row }))
          .sort((a, b) => b.value - a.value || a.row - b.row)
          .map(({ row }) => row);
        expect([...order!]).toEqual(expected);
      }),
    );
  });
});

describe("toggleSort", () => {
  it("cycles ascending, descending, unsorted", () => {
    const asc = toggleSort([], "a");
    const desc = toggleSort(asc, "a");
    expect(asc).toEqual([{ column: "a", direction: "asc" }]);
    expect(desc).toEqual([{ column: "a", direction: "desc" }]);
    expect(toggleSort(desc, "a")).toEqual([]);
  });

  it("replaces other keys unless additive", () => {
    const a = toggleSort([], "a");
    expect(toggleSort(a, "b")).toHaveLength(1);
    const both = toggleSort(a, "b", true);
    expect(both.map((key) => key.column)).toEqual(["a", "b"]);
    // Changing the first key keeps its precedence.
    expect(toggleSort(both, "a", true)[0]).toEqual({
      column: "a",
      direction: "desc",
    });
  });
});

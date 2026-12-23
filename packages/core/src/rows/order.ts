import type { ColumnId } from "../types";

/** `order[viewRow]` is the row's index in your data. */
export type RowOrder = Int32Array;

export type SortDirection = "asc" | "desc";

export interface SortKey {
  column: ColumnId;
  direction: SortDirection;
}

export type SortValue = string | number | boolean | Date | null | undefined;

export interface RowOrderOptions {
  /** Rows in your data, before filtering. */
  rowCount: number;
  /** Most significant key first. */
  sort?: readonly SortKey[];
  /** `row` is an index into your data. Required when `sort` is not empty. */
  getSortValue?: (row: number, column: ColumnId) => SortValue;
  /** Keep the row? `row` is an index into your data. */
  filter?: ((row: number) => boolean) | undefined;
}

/**
 * Work out which data row shows at each position. Returns null when the data
 * is shown as is, so the common case costs nothing.
 *
 * Sorting is stable. Blanks (null, undefined, "" and NaN) go last in both
 * directions, as they do in spreadsheets.
 */
export function createRowOrder({
  rowCount,
  sort = [],
  getSortValue,
  filter,
}: RowOrderOptions): RowOrder | null {
  if (sort.length === 0 && !filter) return null;

  let order = new Int32Array(rowCount);
  let kept = 0;
  for (let row = 0; row < rowCount; row++) {
    if (!filter || filter(row)) order[kept++] = row;
  }
  order = order.slice(0, kept);
  if (sort.length === 0 || !getSortValue) return order;

  // Read each value once up front: a comparator that called back into
  // consumer code would do it ~2·n·log n times.
  const comparators = sort.map(({ column, direction }) =>
    createComparator(order, rowCount, direction, (row) =>
      getSortValue(row, column),
    ),
  );
  const [first, ...rest] = comparators;
  return order.sort((a, b) => {
    let result = first!(a, b);
    for (let i = 0; result === 0 && i < rest.length; i++)
      result = rest[i]!(a, b);
    return result;
  });
}

/** Header click: ascending, then descending, then unsorted. */
export function toggleSort(
  sort: readonly SortKey[],
  column: ColumnId,
  /** Keep the other sort keys (Shift+click) instead of replacing them. */
  additive = false,
): readonly SortKey[] {
  const current = sort.find((key) => key.column === column);
  const next: SortKey | null = !current
    ? { column, direction: "asc" }
    : current.direction === "asc"
      ? { column, direction: "desc" }
      : null;
  if (!additive) return next ? [next] : [];
  if (!current) return [...sort, next!];
  return sort.flatMap((key) =>
    key.column === column ? (next ? [next] : []) : [key],
  );
}

type Comparator = (a: number, b: number) => number;

function createComparator(
  rows: RowOrder,
  rowCount: number,
  direction: SortDirection,
  read: (row: number) => SortValue,
): Comparator {
  const sign = direction === "asc" ? 1 : -1;
  const numbers = new Float64Array(rowCount);
  let strings: string[] | undefined;

  for (const row of rows) {
    const value = read(row);
    if (value === null || value === undefined || value === "") {
      numbers[row] = Number.NaN;
    } else if (typeof value === "string") {
      strings = readStrings(rows, rowCount, read);
      break;
    } else {
      numbers[row] = Number(value);
    }
  }

  if (strings) {
    const text = strings;
    const { compare } = new Intl.Collator(undefined, { numeric: true });
    return (a, b) => {
      const x = text[a]!;
      const y = text[b]!;
      if (x === y) return 0;
      if (x === "") return 1;
      if (y === "") return -1;
      return sign * compare(x, y);
    };
  }

  return (a, b) => {
    const x = numbers[a]!;
    const y = numbers[b]!;
    if (x < y) return -sign;
    if (x > y) return sign;
    if (x === y) return 0;
    // At least one is NaN, which compares false with everything.
    return Number(Number.isNaN(x)) - Number(Number.isNaN(y));
  };
}

/** One string anywhere in the column means the whole column compares as text. */
function readStrings(
  rows: RowOrder,
  rowCount: number,
  read: (row: number) => SortValue,
): string[] {
  const strings = new Array<string>(rowCount).fill("");
  for (const row of rows) {
    const value = read(row);
    strings[row] =
      value === null || value === undefined || Number.isNaN(value)
        ? ""
        : value instanceof Date
          ? value.toISOString()
          : String(value);
  }
  return strings;
}

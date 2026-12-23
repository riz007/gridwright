// Every library under test reads cells through this one function, so no grid
// gets cheaper data than another. Values are a pure function of the address:
// nothing is allocated up front, even at a million rows.

const WORDS = ["alpha", "bravo", "delta", "kilo", "lima", "oscar", "tango"];

function hash(row: number, col: number) {
  let h = (row * 374761393 + col * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function cellValue(row: number, col: number): string {
  const h = hash(row, col);
  if (col === 0) return String(row + 1);
  if (col === 1) return `${WORDS[h % 7]} ${WORDS[(h >>> 3) % 7]}`;
  if (col === 2 && row % 5 === 0) {
    // The only multi-line cells: in variable mode these rows grow to 2–4 lines.
    return Array.from(
      { length: 2 + (h % 3) },
      (_, i) => WORDS[(h >>> i) % 7],
    ).join("\n");
  }
  return String(h % 100_000);
}

export const columnLabel = (col: number) => `Col ${col + 1}`;

/** The column the sort scenario sorts by, and the value it sorts on. */
export const SORT_COLUMN = 3;
export const sortValue = (row: number, col: number) => hash(row, col) % 100_000;

/** Column 1 is filtered by a word the first row doesn't have, so the first row must change. */
export const FILTER_COLUMN = 1;
export const FILTER_WORD = WORDS.find(
  (word) => !cellValue(0, FILTER_COLUMN).includes(word),
)!;

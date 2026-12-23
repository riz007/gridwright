// Deterministic fake data: every cell is a pure function of its address, so
// a million rows cost nothing and screenshots are stable.

const FIRST = [
  "Ada",
  "Grace",
  "Linus",
  "Margaret",
  "Ken",
  "Barbara",
  "Dennis",
  "Frances",
  "Alan",
  "Radia",
];
const LAST = [
  "Lovelace",
  "Hopper",
  "Torvalds",
  "Hamilton",
  "Thompson",
  "Liskov",
  "Ritchie",
  "Allen",
  "Kay",
  "Perlman",
];
const CITY = [
  "Dhaka",
  "Lagos",
  "Lima",
  "Oslo",
  "Osaka",
  "Quito",
  "Perth",
  "Tunis",
  "Hanoi",
  "Bern",
];
const NOTES = [
  "Short note.",
  "A longer note that will wrap onto a second line when the column is narrow enough to force it.",
  'Contains a "quoted" phrase and a\ttab.',
  "Three\nseparate\nlines.",
];

export const BASE_COLUMNS = ["ID", "Name", "City", "Score", "Joined", "Notes"];

export function columnLabel(col: number) {
  return BASE_COLUMNS[col] ?? `Metric ${col - BASE_COLUMNS.length + 1}`;
}

/** Cheap integer hash so neighbouring cells don't look related. */
function hash(row: number, col: number) {
  let h = (row * 374761393 + col * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function generatedValue(row: number, col: number): string {
  const h = hash(row, col);
  switch (col) {
    case 0:
      return String(row + 1);
    case 1:
      return `${FIRST[h % 10]} ${LAST[(h >>> 4) % 10]}`;
    case 2:
      return CITY[h % 10]!;
    case 3:
      return ((h % 10_000) / 100).toFixed(2);
    case 4:
      return `20${10 + (h % 16)}-${String(1 + (h % 12)).padStart(2, "0")}-${String(1 + (h % 28)).padStart(2, "0")}`;
    case 5:
      return row % 7 === 0 ? NOTES[h % NOTES.length]! : "";
    default:
      return String(h % 1000);
  }
}

/** What a column sorts by: numbers where the cell is a number. */
export function generatedSortValue(row: number, col: number) {
  const value = generatedValue(row, col);
  return value === "" || [1, 2, 4, 5].includes(col) ? value : Number(value);
}

import {
  countCells,
  type CellChange,
  type VirtualItem,
} from "@gridwright-js/core";
import {
  useClipboard,
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useGridState,
  useRowMeasurement,
  useRowVirtualizer,
} from "@gridwright-js/react";
import { useCallback, useState } from "react";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 34;
const COLUMNS = ["#", "Name", "City", "Score", "Joined", "Notes"];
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
  "A longer note that wraps onto a second line once the column is narrow enough.",
  "Three\nseparate\nlines.",
];

function hash(row: number, col: number) {
  let h = (row * 374761393 + col * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function generated(row: number, col: number): string {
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
      return `20${10 + (h % 16)}-${String(1 + (h % 12)).padStart(2, "0")}`;
    default:
      return row % 7 === 0 ? NOTES[h % NOTES.length]! : "";
  }
}

const columnWidth = (col: number) => (col === 0 ? 90 : col === 5 ? 260 : 150);

export interface DemoGridProps {
  rows: number;
  variable: boolean;
}

export function DemoGrid({ rows: rowCount, variable }: DemoGridProps) {
  const [edits, setEdits] = useState(() => new Map<string, string>());
  const getValue = useCallback(
    (row: number, col: number) =>
      edits.get(`${row}:${col}`) ?? generated(row, col),
    [edits],
  );
  const applyChanges = useCallback((changes: CellChange[]) => {
    setEdits((previous) => {
      const next = new Map(previous);
      for (const { row, col, value } of changes)
        next.set(`${row}:${col}`, value);
      return next;
    });
  }, []);
  const isCellEmpty = useCallback(
    ({ row, col }: { row: number; col: number }) => getValue(row, col) === "",
    [getValue],
  );

  const grid = useGrid({
    rowCount,
    columnCount: COLUMNS.length,
    rowHeight: ROW_HEIGHT,
    measureRows: variable,
    columnWidth,
    headerHeight: HEADER_HEIGHT,
    isCellEmpty,
  });
  const rows = useRowVirtualizer(grid);
  const columns = useColumnVirtualizer(grid);
  const state = useGridState(grid);
  const nav = useGridNavigation(grid);
  const measure = useRowMeasurement(grid);
  const clipboard = useClipboard(grid, {
    getCellValue: getValue,
    onPaste: applyChanges,
    onCut: applyChanges,
  });
  const { width, height } = grid.getContentSize();

  return (
    <div className="gw-demo">
      <div
        {...nav.gridProps}
        {...clipboard}
        aria-label="Demo people"
        className="gw-grid"
      >
        <div style={{ width, height, position: "relative" }}>
          <div
            {...nav.headerGroupProps}
            className="gw-header"
            style={{ width, height: HEADER_HEIGHT }}
          >
            <div {...nav.getRowProps(-1)} className="gw-row gw-header-row">
              {columns.map((col, i) => (
                <div
                  key={col.index}
                  {...nav.getHeaderCellProps(col.index)}
                  className="gw-cell gw-header-cell"
                  style={cellStyle(col, columns[i - 1])}
                >
                  {COLUMNS[col.index]}
                </div>
              ))}
            </div>
          </div>
          <div {...nav.bodyGroupProps}>
            {rows.map((row) => (
              <div
                key={row.index}
                {...nav.getRowProps(row.index)}
                ref={variable ? measure(row.index) : undefined}
                className="gw-row"
                style={{
                  width,
                  transform: `translateY(${HEADER_HEIGHT + row.start}px)`,
                  ...(variable
                    ? { minHeight: ROW_HEIGHT }
                    : { height: row.size }),
                }}
              >
                {columns.map((col, i) => (
                  <div
                    key={col.index}
                    {...nav.getCellProps({ row: row.index, col: col.index })}
                    className="gw-cell"
                    style={cellStyle(col, columns[i - 1])}
                  >
                    {getValue(row.index, col.index)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="gw-status" aria-hidden="true">
        Row {(state.active.row + 1).toLocaleString("en-US")} of{" "}
        {rowCount.toLocaleString("en-US")} · column {state.active.col + 1} ·{" "}
        {countCells(state.selection).toLocaleString("en-US")} selected ·{" "}
        {rows.length} rows in the DOM
      </p>
    </div>
  );
}

/**
 * Cells flow left to right, each with a margin covering the gap since the
 * previous rendered column. Rows then get their height from content, which
 * measured rows need, and the focus-pinned column can sit far from the rest.
 */
function cellStyle(col: VirtualItem, previous: VirtualItem | undefined) {
  const previousEnd = previous ? previous.start + previous.size : 0;
  return { width: col.size, marginLeft: col.start - previousEnd };
}

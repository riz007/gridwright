import { countCells } from "@gridwright-js/core";
import {
  useAnnouncements,
  useCellEditing,
  useClipboard,
  useColumnModel,
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useGridState,
  useHeaderControls,
  useRowMeasurement,
  useRowOrder,
  useRowVirtualizer,
  type CellChange,
  type SortKey,
  type VirtualColumn,
} from "@gridwright-js/react";
import { useCallback, useState, type CSSProperties } from "react";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 34;
const COLUMNS = [
  { id: "0", label: "#", width: 90, pin: "start" as const },
  { id: "1", label: "Name", width: 150 },
  { id: "2", label: "City", width: 150 },
  { id: "3", label: "Score", width: 150 },
  { id: "4", label: "Joined", width: 150 },
  { id: "5", label: "Notes", width: 260 },
];
const getColumnLabel = (column: (typeof COLUMNS)[number]) => column.label;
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

export interface DemoGridProps {
  rows: number;
  variable: boolean;
}

export function DemoGrid({ rows: rowCount, variable }: DemoGridProps) {
  const [edits, setEdits] = useState(() => new Map<string, string>());
  const [sort, setSort] = useState<readonly SortKey[]>([]);
  const model = useColumnModel(COLUMNS);
  const { visible } = model;

  // By data row and column id. The grid below works in positions.
  const read = useCallback(
    (dataRow: number, id: string) =>
      edits.get(`${dataRow}:${id}`) ?? generated(dataRow, Number(id)),
    [edits],
  );
  const getSortValue = useCallback(
    (dataRow: number, id: string) => {
      const value = read(dataRow, id);
      const number = Number(value);
      const numeric = id === "0" || id === "3";
      return numeric && value !== "" && !Number.isNaN(number) ? number : value;
    },
    [read],
  );
  const { layout, toDataRow } = useRowOrder({ rowCount, sort, getSortValue });

  const getValue = useCallback(
    (row: number, col: number) => read(toDataRow(row), visible[col]!.id),
    [read, toDataRow, visible],
  );
  const applyChanges = useCallback(
    (changes: CellChange[]) => {
      setEdits((previous) => {
        const next = new Map(previous);
        for (const { row, col, value } of changes)
          next.set(`${toDataRow(row)}:${visible[col]!.id}`, value);
        return next;
      });
    },
    [toDataRow, visible],
  );
  const isCellEmpty = useCallback(
    ({ row, col }: { row: number; col: number }) => getValue(row, col) === "",
    [getValue],
  );

  const isCellEditable = useCallback(
    ({ col }: { col: number }) => visible[col]!.id !== "0",
    [visible],
  );

  const grid = useGrid({
    ...layout,
    ...model.layout,
    rowHeight: ROW_HEIGHT,
    measureRows: variable,
    headerHeight: HEADER_HEIGHT,
    isCellEmpty,
    isCellEditable,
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
  const editing = useCellEditing(grid, {
    getCellValue: getValue,
    onEdit: (change) => applyChanges([change]),
  });
  const headers = useHeaderControls(grid, {
    columns: model,
    getColumnLabel,
    sort,
    onSortChange: setSort,
  });
  const { regionProps } = useAnnouncements(grid);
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
              {columns.map((col) => (
                <div
                  key={col.index}
                  {...nav.getHeaderCellProps(col.index)}
                  {...headers.getHeaderProps(col.index)}
                  className="gw-cell gw-header-cell"
                  style={cellStyle(col)}
                >
                  {visible[col.index]!.label}
                  <span
                    {...headers.getResizeHandleProps(col.index)}
                    className="gw-resize"
                  />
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
                {columns.map((col) => {
                  const cell = { row: row.index, col: col.index };
                  return (
                    <div
                      key={col.index}
                      {...nav.getCellProps(cell)}
                      className="gw-cell"
                      style={cellStyle(col)}
                    >
                      {editing.isEditing(cell) ? (
                        <input
                          {...editing.editorProps}
                          className="gw-editor"
                          aria-label={visible[col.index]!.label}
                        />
                      ) : (
                        getValue(row.index, col.index)
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p {...regionProps} className="gw-hidden" />
      <p className="gw-status" aria-hidden="true">
        Row {(state.active.row + 1).toLocaleString("en-US")} of{" "}
        {rowCount.toLocaleString("en-US")} · column {state.active.col + 1} ·{" "}
        {countCells(state.selection).toLocaleString("en-US")} selected ·{" "}
        {rows.length} rows in the DOM
      </p>
    </div>
  );
}

function cellStyle(col: VirtualColumn): CSSProperties {
  return {
    width: col.size,
    marginInlineStart: col.gapBefore,
    marginInlineEnd: col.gapAfter,
    ...(col.pin === "start" && {
      position: "sticky",
      insetInlineStart: col.inset,
      zIndex: 1,
    }),
  };
}

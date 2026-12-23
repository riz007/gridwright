import type { CellChange } from "@gridwright-js/core";
import {
  useColumnModel,
  useRowOrder,
  type ColumnDef,
  type SortKey,
} from "@gridwright-js/react";
import { useCallback, useMemo, useState } from "react";
import { columnLabel, generatedSortValue, generatedValue } from "./data";
import { Grid } from "./Grid";

const ROW_COUNTS = [100, 10_000, 100_000, 1_000_000];

function readInitialParams() {
  const params = new URLSearchParams(location.search);
  const rows = Number(params.get("rows"));
  const cols = Number(params.get("cols"));
  return {
    rowCount: ROW_COUNTS.includes(rows) ? rows : 100_000,
    columnCount: cols > 0 ? Math.min(cols, 1000) : 50,
    measureRows: params.get("variable") === "1",
    // Columns to pin on each side.
    pinned: Number(params.get("pin")) || 0,
    direction:
      params.get("dir") === "rtl" ? ("rtl" as const) : ("ltr" as const),
  };
}

function createColumns(count: number, pinned: number): ColumnDef[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i),
    width: i === 0 ? 90 : i === 5 ? 260 : 140,
    pin: i < pinned ? "start" : i >= count - pinned ? "end" : undefined,
  }));
}

const getColumnLabel = (column: ColumnDef) => columnLabel(Number(column.id));

export function App() {
  const [initial] = useState(readInitialParams);
  const [rowCount, setRowCount] = useState(initial.rowCount);
  const [measureRows, setMeasureRows] = useState(initial.measureRows);
  const [edits, setEdits] = useState(() => new Map<string, string>());

  const [sort, setSort] = useState<readonly SortKey[]>([]);
  const [city, setCity] = useState("");
  const columns = useColumnModel(() =>
    createColumns(initial.columnCount, initial.pinned),
  );

  // Data is addressed by data row and column id; the grid by position.
  const read = useCallback(
    (dataRow: number, column: string) =>
      edits.get(`${dataRow}:${column}`) ??
      generatedValue(dataRow, Number(column)),
    [edits],
  );
  const getSortValue = useCallback(
    (dataRow: number, column: string) =>
      edits.get(`${dataRow}:${column}`) ??
      generatedSortValue(dataRow, Number(column)),
    [edits],
  );
  const filter = useMemo(() => {
    const query = city.trim().toLowerCase();
    if (query === "") return undefined;
    return (dataRow: number) =>
      read(dataRow, "2").toLowerCase().includes(query);
  }, [city, read]);
  const { layout, toDataRow } = useRowOrder({
    rowCount,
    sort,
    getSortValue,
    filter,
  });

  const { visible } = columns;
  const getCellValue = useCallback(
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

  return (
    <main className="app">
      <header className="toolbar">
        <h1>gridwright playground</h1>
        <label>
          Rows{" "}
          <select
            value={rowCount}
            onChange={(e) => setRowCount(Number(e.target.value))}
          >
            {ROW_COUNTS.map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={measureRows}
            onChange={(e) => setMeasureRows(e.target.checked)}
          />{" "}
          Variable row heights
        </label>
        <label>
          City{" "}
          <input
            type="search"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </label>
        <span className="hint">
          {edits.size > 0
            ? `${edits.size} edited cells`
            : "Try copy/paste with a spreadsheet"}
        </span>
      </header>
      <Grid
        // Switching height modes is a different layout; start fresh.
        key={String(measureRows)}
        label="Generated people"
        rowLayout={layout}
        columns={columns}
        direction={initial.direction}
        sort={sort}
        onSortChange={setSort}
        measureRows={measureRows}
        getCellValue={getCellValue}
        getColumnLabel={getColumnLabel}
        onChange={applyChanges}
      />
    </main>
  );
}

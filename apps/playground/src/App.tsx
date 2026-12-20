import type { CellChange } from "@gridwright-js/core";
import { useCallback, useState } from "react";
import { columnLabel, generatedValue } from "./data";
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
  };
}

export function App() {
  const [initial] = useState(readInitialParams);
  const [rowCount, setRowCount] = useState(initial.rowCount);
  const [measureRows, setMeasureRows] = useState(initial.measureRows);
  const [edits, setEdits] = useState(() => new Map<string, string>());

  const getCellValue = useCallback(
    (row: number, col: number) =>
      edits.get(`${row}:${col}`) ?? generatedValue(row, col),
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
        rowCount={rowCount}
        columnCount={initial.columnCount}
        measureRows={measureRows}
        getCellValue={getCellValue}
        getColumnLabel={columnLabel}
        onChange={applyChanges}
      />
    </main>
  );
}

import type { CellChange, VirtualItem } from "@gridwright-js/core";
import { countCells } from "@gridwright-js/core";
import {
  useClipboard,
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useGridState,
  useRowMeasurement,
  useRowVirtualizer,
} from "@gridwright-js/react";
import { useCallback } from "react";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 36;

interface GridProps {
  label: string;
  rowCount: number;
  columnCount: number;
  measureRows: boolean;
  getCellValue(row: number, col: number): string;
  getColumnLabel(col: number): string;
  onChange(changes: CellChange[]): void;
}

export function Grid({
  label,
  rowCount,
  columnCount,
  measureRows,
  getCellValue,
  getColumnLabel,
  onChange,
}: GridProps) {
  const columnWidth = useCallback(
    (col: number) => (col === 0 ? 90 : col === 5 ? 260 : 140),
    [],
  );
  const isCellEmpty = useCallback(
    ({ row, col }: { row: number; col: number }) =>
      getCellValue(row, col) === "",
    [getCellValue],
  );

  const grid = useGrid({
    rowCount,
    columnCount,
    rowHeight: ROW_HEIGHT,
    measureRows,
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
    getCellValue,
    onPaste: onChange,
    onCut: onChange,
  });
  const { width, height } = grid.getContentSize();

  return (
    <>
      <div
        {...nav.gridProps}
        {...clipboard}
        aria-label={label}
        className="grid"
      >
        <div style={{ width, height, position: "relative" }}>
          <div
            {...nav.headerGroupProps}
            className="grid-header"
            style={{ width, height: HEADER_HEIGHT }}
          >
            <div {...nav.getRowProps(-1)} className="grid-row">
              {columns.map((col, i) => (
                <div
                  key={col.index}
                  {...nav.getHeaderCellProps(col.index)}
                  className="grid-cell grid-header-cell"
                  style={cellStyle(col, columns[i - 1])}
                >
                  {getColumnLabel(col.index)}
                </div>
              ))}
            </div>
          </div>
          <div {...nav.bodyGroupProps}>
            {rows.map((row) => (
              <div
                key={row.index}
                {...nav.getRowProps(row.index)}
                ref={measureRows ? measure(row.index) : undefined}
                className="grid-row"
                style={{
                  transform: `translate3d(0, ${HEADER_HEIGHT + row.start}px, 0)`,
                  ...(measureRows
                    ? { minHeight: ROW_HEIGHT }
                    : { height: row.size }),
                }}
              >
                {columns.map((col, i) => (
                  <div
                    key={col.index}
                    {...nav.getCellProps({ row: row.index, col: col.index })}
                    className="grid-cell"
                    style={cellStyle(col, columns[i - 1])}
                  >
                    {getCellValue(row.index, col.index)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="status" aria-hidden="true">
        Active: R{state.active.row + 1} C{state.active.col + 1} · Selected:{" "}
        {countCells(state.selection).toLocaleString()} · Rendered rows:{" "}
        {rows.length}
      </p>
    </>
  );
}

/**
 * Cells flow left to right with a margin covering the gap since the previous
 * rendered column. That keeps rows measurable (heights come from content) and
 * copes with the focus-pinned column sitting far from the others.
 */
function cellStyle(col: VirtualItem, previous: VirtualItem | undefined) {
  const previousEnd = previous ? previous.start + previous.size : 0;
  return { width: col.size, marginLeft: col.start - previousEnd };
}

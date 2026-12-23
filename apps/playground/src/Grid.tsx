import { countCells } from "@gridwright-js/core";
import {
  useAnnouncements,
  useCellEditing,
  useClipboard,
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useGridState,
  useHeaderControls,
  useRowMeasurement,
  useRowVirtualizer,
  type CellChange,
  type ColumnDef,
  type ColumnModel,
  type GridOptions,
  type SortKey,
  type VirtualColumn,
} from "@gridwright-js/react";
import { useCallback, type CSSProperties } from "react";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 36;

interface GridProps {
  label: string;
  rowLayout: Pick<GridOptions, "rowCount" | "rowOrder">;
  columns: ColumnModel;
  direction: "ltr" | "rtl";
  sort: readonly SortKey[];
  onSortChange(sort: readonly SortKey[]): void;
  measureRows: boolean;
  getCellValue(row: number, col: number): string;
  getColumnLabel(column: ColumnDef): string;
  onChange(changes: CellChange[]): void;
}

export function Grid({
  label,
  rowLayout,
  columns: model,
  direction,
  sort,
  onSortChange,
  measureRows,
  getCellValue,
  getColumnLabel,
  onChange,
}: GridProps) {
  const isCellEmpty = useCallback(
    ({ row, col }: { row: number; col: number }) =>
      getCellValue(row, col) === "",
    [getCellValue],
  );

  const { visible } = model;
  // The ID column is the row's identity, so it is read-only.
  const isCellEditable = useCallback(
    ({ col }: { col: number }) => visible[col]!.id !== "0",
    [visible],
  );

  const grid = useGrid({
    ...rowLayout,
    ...model.layout,
    direction,
    rowHeight: ROW_HEIGHT,
    measureRows,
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
    getCellValue,
    onPaste: onChange,
    onCut: onChange,
  });
  const editing = useCellEditing(grid, {
    getCellValue,
    onEdit: (change) => onChange([change]),
  });
  const headers = useHeaderControls(grid, {
    columns: model,
    getColumnLabel,
    sort,
    onSortChange,
  });
  const { regionProps } = useAnnouncements(grid);
  const { width, height } = grid.getContentSize();

  return (
    <>
      <div
        {...nav.gridProps}
        {...clipboard}
        aria-label={label}
        className="grid"
        dir={direction}
      >
        <div style={{ width, height, position: "relative" }}>
          <div
            {...nav.headerGroupProps}
            className="grid-header"
            style={{ width, height: HEADER_HEIGHT }}
          >
            <div {...nav.getRowProps(-1)} className="grid-row">
              {columns.map((col) => (
                <div
                  key={col.index}
                  {...nav.getHeaderCellProps(col.index)}
                  {...headers.getHeaderProps(col.index)}
                  className="grid-cell grid-header-cell"
                  style={cellStyle(col)}
                >
                  {getColumnLabel(visible[col.index]!)}
                  <span
                    {...headers.getResizeHandleProps(col.index)}
                    className="resize-handle"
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
                ref={measureRows ? measure(row.index) : undefined}
                className="grid-row"
                style={{
                  width,
                  transform: `translate3d(0, ${HEADER_HEIGHT + row.start}px, 0)`,
                  ...(measureRows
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
                      className="grid-cell"
                      style={cellStyle(col)}
                    >
                      {editing.isEditing(cell) ? (
                        <input
                          {...editing.editorProps}
                          className="cell-editor"
                          aria-label={getColumnLabel(visible[col.index]!)}
                        />
                      ) : (
                        getCellValue(row.index, col.index)
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p {...regionProps} className="visually-hidden" />
      <p className="status" aria-hidden="true">
        Active: R{state.active.row + 1} C{state.active.col + 1} · Selected:{" "}
        {countCells(state.selection).toLocaleString()} · Rendered rows:{" "}
        {rows.length}
      </p>
    </>
  );
}

/**
 * Cells flow in a row, with margins covering the columns that aren't rendered.
 * That keeps rows measurable (heights come from content) and lets pinned
 * columns be sticky.
 */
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
    ...(col.pin === "end" && {
      position: "sticky",
      insetInlineEnd: col.inset,
      zIndex: 1,
    }),
  };
}

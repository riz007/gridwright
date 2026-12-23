import {
  AllCommunityModule,
  ModuleRegistry,
  type ColDef,
  type GridApi,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useMemo } from "react";
import {
  cellValue,
  columnLabel,
  FILTER_COLUMN,
  FILTER_WORD,
  SORT_COLUMN,
  sortValue,
} from "../data";
import { find, type Adapter, type GridProps } from "./index";

ModuleRegistry.registerModules([AllCommunityModule]);

interface Row {
  row: number;
}

const getRowId = ({ data }: { data: Row }) => String(data.row);

function AgGrid({ scenario, onReady }: GridProps) {
  const { rows, cols, mode, pin } = scenario;
  const rowData = useMemo<Row[]>(
    () => Array.from({ length: rows }, (_, row) => ({ row })),
    [rows],
  );
  const columnDefs = useMemo<ColDef<Row>[]>(
    () =>
      Array.from({ length: cols }, (_, col) => ({
        colId: String(col),
        headerName: columnLabel(col),
        width: 120,
        pinned: col < pin ? "left" : col >= cols - pin ? "right" : null,
        valueGetter: ({ data }) =>
          col === SORT_COLUMN
            ? sortValue(data!.row, col)
            : cellValue(data!.row, col),
        // Skips AG Grid's type inference, which would read the values again.
        cellDataType: false,
        ...(col === FILTER_COLUMN && { filter: "agTextColumnFilter" }),
        // Only column 2 has multi-line cells.
        ...(mode === "variable" &&
          col === 2 && {
            autoHeight: true,
            cellStyle: { whiteSpace: "pre-wrap", lineHeight: "16px" },
          }),
      })),
    [cols, mode, pin],
  );

  return (
    <div style={{ height: "100%" }}>
      <AgGridReact<Row>
        rowData={rowData}
        columnDefs={columnDefs}
        getRowId={getRowId}
        rowHeight={32}
        headerHeight={32}
        rowBuffer={4}
        animateRows={false}
        onGridReady={({ api }: { api: GridApi<Row> }) =>
          onReady({
            sort: () =>
              api.applyColumnState({
                state: [{ colId: String(SORT_COLUMN), sort: "asc" }],
              }),
            filter: () =>
              api.setFilterModel({
                [FILTER_COLUMN]: {
                  filterType: "text",
                  type: "contains",
                  filter: FILTER_WORD,
                },
              }),
            setWidth: (newWidth) =>
              api.setColumnWidths([{ key: "1", newWidth }]),
          })
        }
      />
    </div>
  );
}

export const adapter: Adapter = {
  Grid: AgGrid,
  scroller: find(".ag-grid-viewport"),
};

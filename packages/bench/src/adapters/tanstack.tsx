import {
  columnFilteringFeature,
  columnSizingFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import {
  cellValue,
  columnLabel,
  FILTER_COLUMN,
  FILTER_WORD,
  SORT_COLUMN,
  sortValue,
} from "../data";
import { find, type Adapter, type GridProps } from "./index";

interface Row {
  row: number;
}

const features = tableFeatures({
  columnSizingFeature,
  rowSortingFeature,
  columnFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
});
const helper = createColumnHelper<typeof features, Row>();

const HEADER_HEIGHT = 32;

// Follows TanStack's own virtualized rows and columns examples. It has no
// keyboard navigation, focus handling or selection: with TanStack those are
// yours to write, so this is less work per frame than the other two do.
function TanStackGrid({ scenario, onReady }: GridProps) {
  const { rows: rowCount, cols, mode } = scenario;
  const container = useRef<HTMLDivElement>(null);
  const data = useMemo<Row[]>(
    () => Array.from({ length: rowCount }, (_, row) => ({ row })),
    [rowCount],
  );
  const columns = useMemo(
    () =>
      helper.columns(
        Array.from({ length: cols }, (_, col) =>
          helper.accessor(
            ({ row }): string | number =>
              col === SORT_COLUMN ? sortValue(row, col) : cellValue(row, col),
            {
              id: String(col),
              header: columnLabel(col),
              size: 120,
              filterFn: "includesString",
            },
          ),
        ),
      ),
    [cols],
  );
  const table = useTable({ features, columns, data });
  const { rows } = table.getRowModel();
  const leafColumns = table.getAllLeafColumns();

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => container.current,
    estimateSize: () => 32,
    getItemKey: (index) => rows[index]!.id,
    overscan: 4,
    scrollMargin: HEADER_HEIGHT,
  });
  const columnVirtualizer = useVirtualizer({
    horizontal: true,
    count: cols,
    getScrollElement: () => container.current,
    estimateSize: (index) => leafColumns[index]!.getSize(),
    overscan: 2,
  });

  useEffect(() => {
    onReady({
      sort: () => table.setSorting([{ id: String(SORT_COLUMN), desc: false }]),
      filter: () =>
        table.setColumnFilters([
          { id: String(FILTER_COLUMN), value: FILTER_WORD },
        ]),
      setWidth(width) {
        table.setColumnSizing({ "1": width });
        columnVirtualizer.resizeItem(1, width);
      },
    });
  }, [onReady, table, columnVirtualizer]);

  const width = columnVirtualizer.getTotalSize();
  const virtualColumns = columnVirtualizer.getVirtualItems();

  return (
    <div
      ref={container}
      role="grid"
      aria-label="Benchmark grid"
      aria-rowcount={rows.length + 1}
      aria-colcount={cols}
      style={{
        height: "100%",
        overflow: "auto",
        position: "relative",
        contain: "strict",
        overflowAnchor: "none",
      }}
    >
      <div
        role="row"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 1,
          width,
          height: HEADER_HEIGHT,
          background: "#eee",
        }}
      >
        {virtualColumns.map((col) => (
          <div
            key={col.key}
            role="columnheader"
            aria-colindex={col.index + 1}
            style={cellStyle(col.start, col.size)}
          >
            {columnLabel(col.index)}
          </div>
        ))}
      </div>
      <div
        role="rowgroup"
        style={{ width, height: rowVirtualizer.getTotalSize() }}
      >
        {rowVirtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index]!;
          return (
            <div
              key={item.key}
              role="row"
              aria-rowindex={item.index + 2}
              data-index={item.index}
              ref={mode === "variable" ? rowVirtualizer.measureElement : null}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                display: "flex",
                transform: `translateY(${item.start}px)`,
                ...(mode === "variable"
                  ? { minHeight: 32 }
                  : { height: item.size }),
              }}
            >
              {virtualColumns.map((col, i) => {
                const previous = virtualColumns[i - 1];
                const gap = col.start - (previous?.end ?? 0);
                const cell = row.getAllCells()[col.index]!;
                return (
                  <div
                    key={col.key}
                    role="gridcell"
                    aria-colindex={col.index + 1}
                    style={{
                      ...CELL,
                      flex: "none",
                      width: col.size,
                      marginLeft: gap,
                    }}
                  >
                    {cell.getValue() as string | number}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const CELL: CSSProperties = {
  boxSizing: "border-box",
  padding: "6px 8px",
  whiteSpace: "pre-wrap",
  overflow: "hidden",
  borderRight: "1px solid #ddd",
  borderBottom: "1px solid #ddd",
};

const cellStyle = (left: number, width: number): CSSProperties => ({
  ...CELL,
  position: "absolute",
  height: "100%",
  left,
  width,
});

export const adapter: Adapter = {
  Grid: TanStackGrid,
  scroller: find('[role="grid"]'),
};

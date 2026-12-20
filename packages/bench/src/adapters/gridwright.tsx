import type { VirtualItem } from "@gridwright-js/core";
import {
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useRowMeasurement,
  useRowVirtualizer,
} from "@gridwright-js/react";
import { useCallback, useRef } from "react";
import { cellValue, columnLabel } from "../data";
import type { MeasureStrategy, Scenario } from "../scenario";
import { usePerRowObservers, useRectMeasurement } from "./measure-variants";

const ROW_HEIGHT = 32;
const HEADER_HEIGHT = 32;
const COLUMN_WIDTH = 120;

const MEASURE_HOOKS = {
  shared: useRowMeasurement,
  "per-row": usePerRowObservers,
  rect: useRectMeasurement,
} satisfies Record<MeasureStrategy, unknown>;

// The same markup a consumer would write from the README, with navigation and
// ARIA wired in: measuring the grid without them would flatter it.
export function GridwrightGrid({ scenario }: { scenario: Scenario }) {
  const measureRows = scenario.mode === "variable";
  const grid = useGrid({
    rowCount: scenario.rows,
    columnCount: scenario.cols,
    rowHeight: ROW_HEIGHT,
    measureRows,
    columnWidth: COLUMN_WIDTH,
    headerHeight: HEADER_HEIGHT,
  });
  const rows = useRowVirtualizer(grid);
  const columns = useColumnVirtualizer(grid);
  const nav = useGridNavigation(grid);
  const container = useRef<HTMLElement | null>(null);

  // `scenario.measure` never changes for the life of the page, so this always
  // calls the same hook.
  const measure = MEASURE_HOOKS[scenario.measure](grid, container);

  const navRef = nav.gridProps.ref;
  const gridRef = useCallback(
    (el: HTMLElement | null) => {
      container.current = el;
      navRef?.(el);
    },
    [navRef],
  );

  const { width, height } = grid.getContentSize();

  return (
    <div
      {...nav.gridProps}
      ref={gridRef}
      aria-label="Benchmark grid"
      style={{
        height: "100%",
        overflow: "auto",
        position: "relative",
        contain: "strict",
        overflowAnchor: "none",
      }}
    >
      <div style={{ width, height, position: "relative" }}>
        <div
          {...nav.headerGroupProps}
          style={{
            position: "sticky",
            top: 0,
            zIndex: 1,
            height: HEADER_HEIGHT,
            background: "#eee",
          }}
        >
          <div
            {...nav.getRowProps(-1)}
            style={{ display: "flex", height: "100%" }}
          >
            {columns.map((col, i) => (
              <div
                key={col.index}
                {...nav.getHeaderCellProps(col.index)}
                style={cellStyle(col, columns[i - 1])}
              >
                {columnLabel(col.index)}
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
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                display: "flex",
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
                  style={cellStyle(col, columns[i - 1])}
                >
                  {cellValue(row.index, col.index)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function cellStyle(col: VirtualItem, previous: VirtualItem | undefined) {
  const previousEnd = previous ? previous.start + previous.size : 0;
  return {
    width: col.size,
    marginLeft: col.start - previousEnd,
    flex: "none",
    boxSizing: "border-box" as const,
    padding: "6px 8px",
    whiteSpace: "pre-wrap" as const,
    overflow: "hidden",
    borderRight: "1px solid #ddd",
    borderBottom: "1px solid #ddd",
  };
}

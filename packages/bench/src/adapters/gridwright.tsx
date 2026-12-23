import {
  useColumnModel,
  useColumnVirtualizer,
  useGrid,
  useGridNavigation,
  useRowMeasurement,
  useRowOrder,
  useRowVirtualizer,
  type SortKey,
  type VirtualColumn,
} from "@gridwright-js/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  cellValue,
  columnLabel,
  FILTER_COLUMN,
  FILTER_WORD,
  SORT_COLUMN,
  sortValue,
} from "../data";
import type { MeasureStrategy } from "../scenario";
import { find, type Adapter, type GridProps } from "./index";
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
function GridwrightGrid({ scenario, onReady }: GridProps) {
  const measureRows = scenario.mode === "variable";
  const [sort, setSort] = useState<readonly SortKey[]>([]);
  const [filter, setFilter] = useState<(row: number) => boolean>();
  const model = useColumnModel(() =>
    Array.from({ length: scenario.cols }, (_, i) => ({
      id: String(i),
      width: COLUMN_WIDTH,
      pin:
        i < scenario.pin
          ? ("start" as const)
          : i >= scenario.cols - scenario.pin
            ? ("end" as const)
            : undefined,
    })),
  );
  const { layout, toDataRow } = useRowOrder({
    rowCount: scenario.rows,
    sort,
    getSortValue,
    filter,
  });
  const { resize } = model;
  useEffect(() => {
    onReady({
      sort: () => setSort([{ column: String(SORT_COLUMN), direction: "asc" }]),
      filter: () =>
        setFilter(
          () => (row: number) =>
            cellValue(row, FILTER_COLUMN).includes(FILTER_WORD),
        ),
      setWidth: (width) => resize("1", width),
    });
  }, [onReady, resize]);

  const grid = useGrid({
    ...layout,
    ...model.layout,
    rowHeight: ROW_HEIGHT,
    measureRows,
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
            {columns.map((col) => (
              <div
                key={col.index}
                {...nav.getHeaderCellProps(col.index)}
                style={cellStyle(col)}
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
                width,
                display: "flex",
                transform: `translate3d(0, ${HEADER_HEIGHT + row.start}px, 0)`,
                ...(measureRows
                  ? { minHeight: ROW_HEIGHT }
                  : { height: row.size }),
              }}
            >
              {columns.map((col) => (
                <div
                  key={col.index}
                  {...nav.getCellProps({ row: row.index, col: col.index })}
                  style={cellStyle(col)}
                >
                  {cellValue(toDataRow(row.index), col.index)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const getSortValue = (row: number, column: string) =>
  sortValue(row, Number(column));

function cellStyle(col: VirtualColumn): CSSProperties {
  return {
    width: col.size,
    marginInlineStart: col.gapBefore,
    marginInlineEnd: col.gapAfter,
    ...(col.pin && {
      position: "sticky",
      zIndex: 1,
      background: "#fff",
      [col.pin === "start" ? "insetInlineStart" : "insetInlineEnd"]: col.inset,
    }),
    flex: "none",
    boxSizing: "border-box",
    padding: "6px 8px",
    whiteSpace: "pre-wrap",
    overflow: "hidden",
    borderRight: "1px solid #ddd",
    borderBottom: "1px solid #ddd",
  };
}

export const adapter: Adapter = {
  Grid: GridwrightGrid,
  scroller: find('[role="grid"]'),
};

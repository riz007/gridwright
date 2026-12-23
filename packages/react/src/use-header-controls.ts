import {
  resizeColumn,
  toggleSort,
  type ColumnDef,
  type GridInstance,
  type SortKey,
} from "@gridwright-js/core";
import {
  useMemo,
  useRef,
  type DragEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { getBridge } from "./dom-bridge";
import type { ColumnModel } from "./use-column-model";

/** Pixels per key press when resizing from the keyboard. */
const RESIZE_STEP = 10;

export interface HeaderControlsOptions<C extends ColumnDef> {
  columns: ColumnModel<C>;
  /** Name used in announcements. */
  getColumnLabel(column: C): string;
  /** Leave out `onSortChange` for a grid that doesn't sort. */
  sort?: readonly SortKey[];
  onSortChange?(sort: readonly SortKey[]): void;
  /** Allow moving columns by dragging and from the keyboard. Default true. */
  reorderable?: boolean;
}

export interface HeaderControls {
  /**
   * Spread on the header cell next to `getHeaderCellProps`. Click or Enter
   * sorts (with Shift, as an extra key); Shift+arrow resizes;
   * Ctrl+Shift+arrow, or dragging, moves the column.
   */
  getHeaderProps(col: number): HTMLAttributes<HTMLElement>;
  /** Spread on a drag handle inside the header cell. */
  getResizeHandleProps(col: number): HTMLAttributes<HTMLElement>;
}

/** Sorting, resizing and reordering from the column headers. */
export function useHeaderControls<C extends ColumnDef>(
  grid: GridInstance,
  {
    columns,
    getColumnLabel,
    sort = NO_SORT,
    onSortChange,
    reorderable = true,
  }: HeaderControlsOptions<C>,
): HeaderControls {
  const bridge = getBridge(grid);
  const resizing = useRef<{ x: number; width: number } | null>(null);
  const dragged = useRef<string | null>(null);

  return useMemo(() => {
    const { visible } = columns;
    const towardsEnd = () => (grid.options.direction === "rtl" ? -1 : 1);

    const cycleSort = (column: C, additive: boolean) => {
      if (!onSortChange) return;
      const next = toggleSort(sort, column.id, additive);
      onSortChange(next);
      const direction =
        next.find((key) => key.column === column.id)?.direction ?? null;
      bridge.announce?.((m) => m.sorted(getColumnLabel(column), direction));
    };

    const move = (column: C, toIndex: number) => {
      // Announce where it lands, which is limited to its pin group.
      const group = visible.flatMap((c, i) => (c.pin === column.pin ? i : []));
      const landing = Math.min(Math.max(toIndex, group[0]!), group.at(-1)!);
      if (visible[landing] === column) return;
      columns.move(column.id, landing);
      bridge.revealPending = true;
      bridge.announce?.((m) =>
        m.columnMoved(getColumnLabel(column), landing + 1, visible.length),
      );
    };

    const resize = (column: C, width: number) => {
      const [resized] = resizeColumn([column], column.id, width);
      columns.resize(column.id, width);
      bridge.announce?.((m) =>
        m.columnResized(getColumnLabel(column), resized!.width),
      );
    };

    return {
      getHeaderProps(col) {
        const column = visible[col]!;
        const direction = sort.find((k) => k.column === column.id)?.direction;
        return {
          ...(onSortChange && {
            "aria-sort":
              direction === "asc"
                ? "ascending"
                : direction === "desc"
                  ? "descending"
                  : "none",
            onClick: (event: MouseEvent) => cycleSort(column, event.shiftKey),
          }),
          onKeyDown(event: KeyboardEvent) {
            if (event.target !== event.currentTarget || event.altKey) return;
            const mod = event.ctrlKey || event.metaKey;
            const step =
              event.key === "ArrowRight"
                ? towardsEnd()
                : event.key === "ArrowLeft"
                  ? -towardsEnd()
                  : 0;
            if (event.key === "Enter" && !mod && onSortChange) {
              cycleSort(column, event.shiftKey);
            } else if (step !== 0 && event.shiftKey && mod && reorderable) {
              move(column, col + step);
            } else if (step !== 0 && event.shiftKey && !mod) {
              resize(column, column.width + step * RESIZE_STEP);
            } else return;
            event.preventDefault();
          },
          ...(reorderable && {
            draggable: true,
            onDragStart(event: DragEvent) {
              if (resizing.current) {
                event.preventDefault();
                return;
              }
              dragged.current = column.id;
              event.dataTransfer.effectAllowed = "move";
              // Firefox needs some data before it starts a drag.
              event.dataTransfer.setData("text/plain", getColumnLabel(column));
            },
            onDragOver(event: DragEvent) {
              const source = visible.find((c) => c.id === dragged.current);
              if (source && source.pin === column.pin) event.preventDefault();
            },
            onDrop(event: DragEvent) {
              const source = visible.find((c) => c.id === dragged.current);
              if (!source) return;
              event.preventDefault();
              move(source, col);
            },
            onDragEnd() {
              dragged.current = null;
            },
          }),
        };
      },

      getResizeHandleProps(col) {
        const column = visible[col]!;
        return {
          // The same action is on the header cell's keyboard, so the handle
          // would only be a stray, unreachable control to a screen reader.
          "aria-hidden": true,
          onPointerDown(event: PointerEvent) {
            if (event.button !== 0) return;
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            resizing.current = { x: event.clientX, width: column.width };
          },
          onPointerMove(event: PointerEvent) {
            if (!resizing.current) return;
            const { x, width } = resizing.current;
            columns.resize(
              column.id,
              width + (event.clientX - x) * towardsEnd(),
            );
          },
          onLostPointerCapture() {
            if (!resizing.current) return;
            resizing.current = null;
            bridge.announce?.((m) =>
              m.columnResized(getColumnLabel(column), column.width),
            );
          },
          // Releasing the handle would otherwise count as a click and sort.
          onClick: (event: MouseEvent) => event.stopPropagation(),
        };
      },
    };
  }, [grid, bridge, columns, getColumnLabel, sort, onSortChange, reorderable]);
}

const NO_SORT: readonly SortKey[] = [];

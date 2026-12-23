import {
  createGrid,
  type GridInstance,
  type GridOptions,
  type GridState,
  type VirtualColumn,
  type VirtualItem,
} from "@gridwright-js/core";
import { useState, useSyncExternalStore } from "react";

/**
 * Create a grid instance for the lifetime of the component. Options are
 * applied on every render, so keep function options (like `columnWidth`)
 * stable with useCallback or the column layout is rebuilt each time.
 */
export function useGrid(options: GridOptions): GridInstance {
  const [grid] = useState(() => createGrid(options));
  // Applying options during render keeps counts and geometry in step with
  // the data being rendered right now; setOptions never notifies.
  grid.setOptions(options);
  return grid;
}

export function useRowVirtualizer(grid: GridInstance): readonly VirtualItem[] {
  return useSyncExternalStore(
    grid.subscribe,
    grid.getVirtualRows,
    grid.getVirtualRows,
  );
}

export function useColumnVirtualizer(
  grid: GridInstance,
): readonly VirtualColumn[] {
  return useSyncExternalStore(
    grid.subscribe,
    grid.getVirtualColumns,
    grid.getVirtualColumns,
  );
}

export function useGridState(grid: GridInstance): GridState {
  return useSyncExternalStore(grid.subscribe, grid.getState, grid.getState);
}

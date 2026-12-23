import type {
  CellAddress,
  CellChange,
  GridInstance,
} from "@gridwright-js/core";
import { useCallback, useMemo, useRef, type RefCallback } from "react";
import { getBridge } from "./dom-bridge";
import { useGridState } from "./use-grid";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

type EditorElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export interface CellEditingOptions {
  getCellValue(row: number, col: number): string;
  /** Called with the new value when an edit changed something. */
  onEdit(change: CellChange): void;
}

export interface CellEditing {
  /** The cell to render an editor in, or null. */
  editing: CellAddress | null;
  isEditing(cell: CellAddress): boolean;
  /**
   * Spread on an `<input>`, `<textarea>` or `<select>` inside the cell. Give
   * it an `aria-label` as well.
   */
  editorProps: {
    ref: RefCallback<EditorElement>;
    defaultValue: string;
    onBlur(): void;
  };
  /** For custom editors: finish with this value, keeping focus on the cell. */
  commit(value: string): void;
  cancel(): void;
}

/**
 * Editing for the active cell. Enter, F2 or double-click starts it (see
 * `isCellEditable` on the grid); Enter and Tab commit and move on, Escape
 * cancels, and leaving the editor commits.
 */
export function useCellEditing(
  grid: GridInstance,
  { getCellValue, onEdit }: CellEditingOptions,
): CellEditing {
  const { editing, active } = useGridState(grid);
  const bridge = getBridge(grid);
  const editor = useRef<EditorElement | null>(null);

  const save = useCallback(
    ({ row, col }: CellAddress, value: string) => {
      if (value === getCellValue(row, col)) return;
      onEdit({ row, col, value });
      bridge.announce?.((m) => m.editSaved());
    },
    [getCellValue, onEdit, bridge],
  );

  useIsomorphicLayoutEffect(() => {
    bridge.editor = {
      commit(cell) {
        if (editor.current) save(cell, editor.current.value);
      },
      cancel: () => bridge.announce?.((m) => m.editCancelled()),
    };
    return () => {
      bridge.editor = null;
    };
  }, [bridge, save]);

  const editorRef = useCallback((el: EditorElement | null) => {
    if (!el) return;
    editor.current = el;
    el.focus({ preventScroll: true });
    if ("select" in el) el.select();
    return () => {
      editor.current = null;
    };
  }, []);

  return useMemo(() => {
    const finish = (value: string) => {
      const state = grid.getState();
      // Enter, Tab and Escape end the edit before the editor blurs.
      if (!state.editing) return;
      grid.setEditing(false);
      save(state.active, value);
    };
    return {
      editing: editing ? active : null,
      isEditing: (cell) =>
        editing && cell.row === active.row && cell.col === active.col,
      editorProps: {
        ref: editorRef,
        defaultValue: editing ? getCellValue(active.row, active.col) : "",
        onBlur: () => {
          // Still the active element: the whole window lost focus, not the editor.
          const el = editor.current;
          if (el && el !== document.activeElement) finish(el.value);
        },
      },
      commit(value) {
        bridge.focusPending = true;
        finish(value);
      },
      cancel() {
        if (!grid.getState().editing) return;
        bridge.focusPending = true;
        grid.setEditing(false);
        bridge.editor?.cancel();
      },
    };
  }, [grid, bridge, editing, active, editorRef, getCellValue, save]);
}

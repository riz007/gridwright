import {
  copySelection,
  parseTsv,
  resolvePaste,
  toRect,
  type CellChange,
  type GridInstance,
} from "@gridwright-js/core";
import { useMemo, type ClipboardEvent } from "react";
import { getBridge } from "./dom-bridge";

export interface ClipboardOptions {
  getCellValue(row: number, col: number): string;
  /** Called once per paste with every change. The grid never touches your data. */
  onPaste?(changes: CellChange[]): void;
  /** Cut copies, then asks you to clear the cells via this callback. */
  onCut?(changes: CellChange[]): void;
  /** Fired when a disjoint selection was copied as its first range only. */
  onCopyTruncated?(): void;
}

export interface ClipboardHandlers {
  onCopy(event: ClipboardEvent<HTMLElement>): void;
  onCut(event: ClipboardEvent<HTMLElement>): void;
  onPaste(event: ClipboardEvent<HTMLElement>): void;
}

/** Spread the result next to `gridProps` on the grid container. */
export function useClipboard(
  grid: GridInstance,
  options: ClipboardOptions,
): ClipboardHandlers {
  const { getCellValue, onPaste, onCut, onCopyTruncated } = options;

  return useMemo(() => {
    const copy = (event: ClipboardEvent<HTMLElement>) => {
      const { selection, editing } = grid.getState();
      if (editing) return null;
      const payload = copySelection(selection, getCellValue);
      if (!payload) return null;
      event.preventDefault();
      event.clipboardData.setData("text/plain", payload.text);
      event.clipboardData.setData("text/html", payload.html);
      if (payload.truncated) {
        getBridge(grid).announce?.((m) => m.copyTruncated());
        onCopyTruncated?.();
      }
      return payload;
    };

    return {
      onCopy: (event) => {
        copy(event);
      },
      onCut: (event) => {
        const payload = copy(event);
        if (!payload || !onCut) return;
        const changes: CellChange[] = [];
        const { top, bottom, left, right } = payload.rect;
        for (let row = top; row <= bottom; row++) {
          for (let col = left; col <= right; col++)
            changes.push({ row, col, value: "" });
        }
        onCut(changes);
      },
      onPaste: (event) => {
        const { selection, active, editing } = grid.getState();
        if (editing || !onPaste || active.row < 0) return;
        event.preventDefault();
        const current = selection.at(-1);
        const target = current
          ? toRect(current)
          : {
              top: active.row,
              bottom: active.row,
              left: active.col,
              right: active.col,
            };
        const changes = resolvePaste(
          parseTsv(event.clipboardData.getData("text/plain")),
          target,
          {
            rowCount: grid.options.rowCount,
            colCount: grid.options.columnCount,
          },
        );
        if (changes.length > 0) onPaste(changes);
      },
    };
  }, [grid, getCellValue, onPaste, onCut, onCopyTruncated]);
}

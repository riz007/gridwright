import type { ComponentType } from "react";
import type { Library, Scenario } from "../scenario";

/** What the page can ask a mounted grid to do. */
export interface GridControls {
  /** Sort by SORT_COLUMN, ascending. */
  sort(): void;
  /** Show only rows whose FILTER_COLUMN contains FILTER_WORD. */
  filter(): void;
  /** Set the width of the second column. */
  setWidth(width: number): void;
}

export interface GridProps {
  scenario: Scenario;
  onReady(controls: GridControls): void;
}

export interface Adapter {
  Grid: ComponentType<GridProps>;
  scroller(): HTMLElement;
}

export const find = (selector: string) => () => {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`No ${selector} element on the page`);
  return el;
};

// Loaded on demand so no library pays for another's code in heap or parse time.
export const adapters: Record<Library, () => Promise<Adapter>> = {
  gridwright: () => import("./gridwright").then((m) => m.adapter),
  "ag-grid": () => import("./ag-grid").then((m) => m.adapter),
  tanstack: () => import("./tanstack").then((m) => m.adapter),
};

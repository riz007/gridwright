import type { ComponentType } from "react";
import type { Library, Scenario } from "../scenario";
import { GridwrightGrid } from "./gridwright";

export interface Adapter {
  Grid: ComponentType<{ scenario: Scenario }>;
  /** The element that scrolls vertically. */
  scroller(): HTMLElement;
}

const byRole = (role: string) => () => {
  const el = document.querySelector<HTMLElement>(`[role="${role}"]`);
  if (!el) throw new Error(`No [role="${role}"] element on the page`);
  return el;
};

export const adapters: Record<Library, Adapter> = {
  gridwright: { Grid: GridwrightGrid, scroller: byRole("grid") },
};

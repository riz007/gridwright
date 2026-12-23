// Shared by the page and the runner, so the URL is the single description of
// what is being measured.

export const LIBRARIES = ["gridwright", "ag-grid", "tanstack"] as const;
export type Library = (typeof LIBRARIES)[number];

export type RowMode = "fixed" | "variable";

/** Scroll direction. */
export type Axis = "x" | "y";

/**
 * How gridwright measures variable rows. `shared` is what @gridwright-js/react
 * ships; the other two exist only to compare measuring strategies.
 */
export const MEASURE_STRATEGIES = ["shared", "per-row", "rect"] as const;
export type MeasureStrategy = (typeof MEASURE_STRATEGIES)[number];

export interface Scenario {
  lib: Library;
  rows: number;
  cols: number;
  mode: RowMode;
  measure: MeasureStrategy;
  axis: Axis;
  /** Columns pinned on each side. */
  pin: number;
}

export function scenarioToQuery(s: Scenario): string {
  const params = new URLSearchParams({
    lib: s.lib,
    rows: String(s.rows),
    cols: String(s.cols),
    mode: s.mode,
  });
  if (s.mode === "variable") params.set("measure", s.measure);
  if (s.axis === "x") params.set("axis", "x");
  if (s.pin > 0) params.set("pin", String(s.pin));
  return `?${params}`;
}

export function scenarioFromQuery(query: string): Scenario {
  const params = new URLSearchParams(query);
  const lib = params.get("lib") ?? "gridwright";
  const measure = params.get("measure") ?? "shared";
  if (!includes(LIBRARIES, lib)) throw new Error(`Unknown lib "${lib}"`);
  if (!includes(MEASURE_STRATEGIES, measure))
    throw new Error(`Unknown measure strategy "${measure}"`);
  return {
    lib,
    rows: positiveInt(params.get("rows"), 100_000),
    cols: positiveInt(params.get("cols"), 50),
    mode: params.get("mode") === "variable" ? "variable" : "fixed",
    measure,
    axis: params.get("axis") === "x" ? "x" : "y",
    pin: positiveInt(params.get("pin"), 0),
  };
}

export function scenarioLabel(s: Scenario): string {
  const parts = [s.lib, `${formatCount(s.rows)}×${s.cols}`, s.mode];
  if (s.measure !== "shared") parts[2] += `/${s.measure}`;
  if (s.pin > 0) parts.push(`${s.pin}+${s.pin} pinned`);
  if (s.axis === "x") parts.push("sideways");
  return parts.join(" ");
}

export function formatCount(n: number): string {
  if (n >= 1_000_000 && n % 1_000_000 === 0) return `${n / 1_000_000}M`;
  if (n >= 1_000 && n % 1_000 === 0) return `${n / 1_000}k`;
  return String(n);
}

function positiveInt(raw: string | null, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function includes<T extends string>(
  list: readonly T[],
  value: string,
): value is T {
  return (list as readonly string[]).includes(value);
}

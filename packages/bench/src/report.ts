import type { Scenario } from "./scenario";
import type { FrameSummary } from "./stats";

export interface WorkPerFrame {
  /** All main-thread work (CDP TaskDuration), averaged over scroll frames. */
  task: number;
  script: number;
  layout: number;
  style: number;
}

export interface HeapResult {
  seconds: number;
  baselineMB: number;
  midMB: number;
  afterMB: number;
  ratio: number;
  /** afterMB / midMB. Near 1 when growth was warm-up; a leak keeps it well above. */
  secondHalfGrowth: number;
}

export interface ScenarioResult {
  scenario: Scenario;
  label: string;
  /** Median of `mountRuns`. */
  mountMs: number;
  mountRuns: number[];
  /** Intervals from every run pooled together. */
  scroll: FrameSummary;
  workPerFrame: WorkPerFrame;
  /** Share of scroll frames with part of the body not painted yet. */
  blankShare: number;
  /** Until the new order is painted. Missing for horizontal scenarios. */
  sortMs?: number;
  filterMs?: number;
  resizeOnTime?: number;
  maxElements: number;
  /** Total distance scrolled across runs; zero would mean nothing was measured. */
  distancePx: number;
  heap?: HeapResult;
}

export interface Meta {
  date: string;
  commit: string;
  dirty: boolean;
  machine: { cpu: string; cores: number; memoryGB: number; os: string };
  browser: string;
  node: string;
  viewport: { width: number; height: number };
  headless: boolean;
  runs: number;
  scroll: { seconds: number; pxPerFrame: number };
}

export interface BudgetResult {
  metric: string;
  scenario: string;
  budget: string;
  actual: string;
  pass: boolean;
}

export interface Report {
  meta: Meta;
  results: ScenarioResult[];
  budgets: BudgetResult[];
}

const pct = (share: number) => `${(share * 100).toFixed(1)}%`;
const ms = (value: number) => value.toFixed(1);

/** Budgets apply to gridwright only; other libraries are there to compare. */
export function checkBudgets(
  results: readonly ScenarioResult[],
): BudgetResult[] {
  const budgets: BudgetResult[] = [];
  for (const r of results) {
    const { rows, cols, lib } = r.scenario;
    if (lib !== "gridwright") continue;
    if (rows === 100_000 && r.sortMs !== undefined) {
      budgets.push({
        metric: "Sort 100k rows",
        scenario: r.label,
        budget: "< 250ms",
        actual: `${ms(r.sortMs)}ms`,
        pass: r.sortMs < 250,
      });
    }
    if (r.resizeOnTime !== undefined) {
      budgets.push({
        metric: "Column resize frame < 16.7ms",
        scenario: r.label,
        budget: "≥ 95% of frames on time",
        actual: pct(r.resizeOnTime),
        pass: r.resizeOnTime >= 0.95,
      });
    }
    if (rows === 100_000 && cols === 50) {
      budgets.push({
        metric: "Initial render",
        scenario: r.label,
        budget: "< 100ms",
        actual: `${ms(r.mountMs)}ms`,
        pass: r.mountMs < 100,
      });
    }
    budgets.push(
      {
        metric: "Scroll frame p95 < 16.7ms",
        scenario: r.label,
        budget: "≥ 95% of frames on time",
        actual: pct(r.scroll.onTime),
        pass: r.scroll.onTime >= 0.95,
      },
      {
        metric: "Scroll frame p99 < 33ms",
        scenario: r.label,
        budget: "≥ 99% miss at most one vsync",
        actual: pct(r.scroll.withinOneMiss),
        pass: r.scroll.withinOneMiss >= 0.99,
      },
      {
        metric: "DOM nodes",
        scenario: r.label,
        budget: "< 2,500 elements",
        actual: r.maxElements.toLocaleString("en-US"),
        pass: r.maxElements < 2500,
      },
    );
    if (r.heap) {
      budgets.push({
        metric: `Heap after ${r.heap.seconds}s scroll`,
        scenario: r.label,
        budget: "< 1.5× post-mount",
        actual: `${r.heap.ratio.toFixed(2)}× (${r.heap.baselineMB.toFixed(1)} → ${r.heap.afterMB.toFixed(1)}MB)`,
        pass: r.heap.ratio < 1.5,
      });
    }
  }
  return budgets;
}

export function toMarkdown({ meta, results, budgets }: Report): string {
  const lines: string[] = [];
  const { machine } = meta;
  lines.push(
    `# gridwright bench — ${meta.date.slice(0, 10)}`,
    "",
    `Commit \`${meta.commit.slice(0, 10)}\`${meta.dirty ? " (uncommitted changes)" : ""} · ` +
      `${meta.browser}${meta.headless ? " headless" : ""} · Node ${meta.node}`,
    "",
    `${machine.cpu}, ${machine.cores} cores, ${machine.memoryGB}GB, ${machine.os} · ` +
      `viewport ${meta.viewport.width}×${meta.viewport.height} · ${meta.runs} runs per scenario · ` +
      `scroll ${meta.scroll.seconds}s at ${meta.scroll.pxPerFrame}px/frame`,
    "",
    "| Scenario | Mount (ms) | Frame p50 / p95 / p99 (ms) | On time | Blank | Long frames | Main thread per frame (ms) | Max elements | Sort / filter (ms) | Heap |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
  );
  for (const r of results) {
    const s = r.scroll;
    const w = r.workPerFrame;
    lines.push(
      `| ${r.label} | ${ms(r.mountMs)} | ${ms(s.p50)} / ${ms(s.p95)} / ${ms(s.p99)} | ${pct(s.onTime)} | ${pct(r.blankShare)} | ` +
        `${s.longFrames} | ${w.task.toFixed(2)} (script ${w.script.toFixed(2)}, layout ${w.layout.toFixed(2)}) | ` +
        `${r.maxElements.toLocaleString("en-US")} | ` +
        `${r.sortMs === undefined ? "–" : `${r.sortMs.toFixed(0)} / ${r.filterMs!.toFixed(0)}`} | ${r.heap ? `${r.heap.ratio.toFixed(2)}× (2nd half ${r.heap.secondHalfGrowth.toFixed(2)}×)` : "–"} |`,
    );
  }

  lines.push(
    "",
    "## Budgets",
    "",
    "| | Metric | Scenario | Budget | Actual |",
    "|---|---|---|---|---|",
  );
  for (const b of budgets) {
    lines.push(
      `| ${b.pass ? "✅" : "❌"} | ${b.metric} | ${b.scenario} | ${b.budget} | ${b.actual} |`,
    );
  }
  lines.push(
    "",
    "Frame budgets are judged per vsync: a frame is on time if it arrived within 1.5 refresh " +
      `intervals (measured idle interval here: ${ms(results[0]?.scroll.vsyncMs ?? Number.NaN)}ms). ` +
      "See packages/bench/README.md for how each number is taken.",
    "",
  );
  return lines.join("\n");
}

export function reportFileStem(meta: Meta): string {
  return `${meta.date.replace(/[:.]/g, "-")}-${meta.commit.slice(0, 7)}`;
}

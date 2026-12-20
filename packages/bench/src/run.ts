// pnpm bench [--rows 10k,100k,1M] [--cols 10,50] [--modes fixed,variable]
//            [--measure shared,per-row,rect] [--runs 3] [--seconds 5] [--px 80]
//            [--heap 60] [--check] [--headed] [--channel chrome] [--out dir]
//
// Builds the scenario page for production, serves it, and measures every
// scenario in a fresh browser context. Writes JSON and markdown to --out.

import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type Page,
} from "@playwright/test";
import { build, preview } from "vite";
import type { ScrollOptions, ScrollSample } from "./protocol.ts";
import {
  checkBudgets,
  reportFileStem,
  toMarkdown,
  type HeapResult,
  type Meta,
  type Report,
  type ScenarioResult,
  type WorkPerFrame,
} from "./report.ts";
import {
  MEASURE_STRATEGIES,
  scenarioLabel,
  scenarioToQuery,
  type MeasureStrategy,
  type RowMode,
  type Scenario,
} from "./scenario.ts";
import { median, summarizeFrames } from "./stats.ts";

const benchRoot = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(benchRoot, "../..");
const VIEWPORT = { width: 1280, height: 800 };

const { values: args } = parseArgs({
  options: {
    rows: { type: "string", default: "10k,100k,1M" },
    cols: { type: "string", default: "10,50" },
    modes: { type: "string", default: "fixed,variable" },
    measure: { type: "string", default: "shared" },
    runs: { type: "string", default: "3" },
    seconds: { type: "string", default: "5" },
    px: { type: "string", default: "80" },
    heap: { type: "string" },
    check: { type: "boolean", default: false },
    headed: { type: "boolean", default: false },
    channel: { type: "string", default: process.env.PW_CHANNEL },
    out: { type: "string", default: path.join(repoRoot, "bench-results") },
  },
});

const runs = positive(args.runs, "--runs");
const scrollOptions: ScrollOptions = {
  seconds: positive(args.seconds, "--seconds"),
  pxPerFrame: positive(args.px, "--px"),
};
const heapSeconds =
  args.heap === undefined ? undefined : positive(args.heap, "--heap");
const scenarios = buildMatrix();

const log = (message: string) => process.stderr.write(`${message}\n`);

log(`Building scenario page…`);
const configFile = path.join(benchRoot, "vite.config.ts");
await build({ configFile, logLevel: "warn" });
const server = await preview({
  configFile,
  logLevel: "warn",
  preview: { strictPort: false },
});
const baseUrl = server.resolvedUrls?.local[0];
if (!baseUrl) throw new Error("Preview server did not report a URL");

const browser = await chromium.launch({
  headless: !args.headed,
  ...(args.channel ? { channel: args.channel } : {}),
});

let report: Report;
try {
  const results: ScenarioResult[] = [];
  for (const scenario of scenarios) {
    const label = scenarioLabel(scenario);
    log(`${label}…`);
    const result = await measureScenario(browser, scenario, label);
    if (
      heapSeconds !== undefined &&
      scenario.rows === 100_000 &&
      scenario.cols === 50
    ) {
      log(`${label}: heap over ${heapSeconds}s…`);
      result.heap = await measureHeap(browser, scenario, heapSeconds);
    }
    results.push(result);
  }
  report = {
    meta: await collectMeta(browser),
    results,
    budgets: checkBudgets(results),
  };
} finally {
  await browser.close();
  await server.close();
}

const markdown = toMarkdown(report);
await mkdir(args.out, { recursive: true });
const stem = path.join(args.out, reportFileStem(report.meta));
await writeFile(`${stem}.json`, `${JSON.stringify(report, null, 2)}\n`);
await writeFile(`${stem}.md`, markdown);
await writeFile(path.join(args.out, "latest.md"), markdown);
process.stdout.write(markdown);
log(`\nWrote ${path.relative(process.cwd(), stem)}.{json,md}`);

const failed = report.budgets.filter((b) => !b.pass);
if (args.check && failed.length > 0) {
  log(`${failed.length} budget(s) failed.`);
  process.exitCode = 1;
}

// ---------------------------------------------------------------------------

async function openScenario(context: BrowserContext, scenario: Scenario) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(`${baseUrl}${scenarioToQuery(scenario)}`);
  await page.waitForFunction(
    () => window.__bench ?? window.__benchError,
    null,
    { timeout: 60_000 },
  );
  const error = await page.evaluate(() => window.__benchError);
  if (error) throw new Error(`${scenarioLabel(scenario)}: ${error}`);
  return { page, cdp };
}

async function measureScenario(
  browser: Browser,
  scenario: Scenario,
  label: string,
): Promise<ScenarioResult> {
  const mountRuns: number[] = [];
  const samples: ScrollSample[] = [];
  const work: WorkPerFrame[] = [];

  for (let run = 0; run < runs; run++) {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
    });
    try {
      const { page, cdp } = await openScenario(context, scenario);
      mountRuns.push(await page.evaluate(() => window.__bench!.mountMs));

      const before = await cdpMetrics(cdp);
      const sample = await scroll(page, scrollOptions);
      const after = await cdpMetrics(cdp);
      samples.push(sample);

      const perFrame = (name: string) =>
        (((after[name] ?? 0) - (before[name] ?? 0)) * 1000) /
        Math.max(1, sample.intervals.length);
      work.push({
        task: perFrame("TaskDuration"),
        script: perFrame("ScriptDuration"),
        layout: perFrame("LayoutDuration"),
        style: perFrame("RecalcStyleDuration"),
      });
    } finally {
      await context.close();
    }
  }

  const pooled: ScrollSample = {
    vsyncMs: median(samples.map((s) => s.vsyncMs)),
    intervals: samples.flatMap((s) => s.intervals),
    longFrames: samples.flatMap((s) => s.longFrames),
    maxElements: Math.max(...samples.map((s) => s.maxElements)),
    distancePx: samples.reduce((sum, s) => sum + s.distancePx, 0),
  };
  if (pooled.distancePx === 0)
    throw new Error(`${label}: the grid never scrolled`);
  const medianOf = (key: keyof WorkPerFrame) => median(work.map((w) => w[key]));

  return {
    scenario,
    label,
    mountMs: median(mountRuns),
    mountRuns,
    scroll: summarizeFrames(pooled),
    workPerFrame: {
      task: medianOf("task"),
      script: medianOf("script"),
      layout: medianOf("layout"),
      style: medianOf("style"),
    },
    maxElements: pooled.maxElements,
    distancePx: pooled.distancePx,
  };
}

async function measureHeap(
  browser: Browser,
  scenario: Scenario,
  seconds: number,
): Promise<HeapResult> {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
  });
  try {
    const { page, cdp } = await openScenario(context, scenario);
    const usedMB = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      return ((await cdpMetrics(cdp)).JSHeapUsedSize ?? 0) / 2 ** 20;
    };
    const baselineMB = await usedMB();
    // Read halfway as well: warm-up growth happens early and then stops,
    // while a leak keeps growing through the second half.
    await scroll(page, { ...scrollOptions, seconds: seconds / 2 });
    const midMB = await usedMB();
    await scroll(page, { ...scrollOptions, seconds: seconds / 2 });
    const afterMB = await usedMB();
    return {
      seconds,
      baselineMB,
      midMB,
      afterMB,
      ratio: afterMB / baselineMB,
      secondHalfGrowth: afterMB / midMB,
    };
  } finally {
    await context.close();
  }
}

function scroll(page: Page, options: ScrollOptions) {
  return page.evaluate((o) => window.__bench!.scroll(o), options);
}

async function cdpMetrics(cdp: CDPSession): Promise<Record<string, number>> {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

async function collectMeta(browser: Browser): Promise<Meta> {
  const git = (...gitArgs: string[]) =>
    execFileSync("git", gitArgs, { cwd: repoRoot, encoding: "utf8" }).trim();
  return {
    date: new Date().toISOString(),
    commit: git("rev-parse", "HEAD"),
    dirty: git("status", "--porcelain", "--untracked-files=no") !== "",
    machine: {
      cpu: os.cpus()[0]?.model ?? "unknown CPU",
      cores: os.cpus().length,
      memoryGB: Math.round(os.totalmem() / 2 ** 30),
      os: `${os.type()} ${os.release()} ${os.arch()}`,
    },
    browser: `${args.channel ?? "chromium"} ${browser.version()}`,
    node: process.versions.node,
    viewport: VIEWPORT,
    headless: !args.headed,
    runs,
    scroll: scrollOptions,
  };
}

function buildMatrix(): Scenario[] {
  const rows = list(args.rows).map(parseCount);
  const cols = list(args.cols).map((c) => positive(c, "--cols"));
  const modes = list(args.modes).map((m): RowMode => {
    if (m !== "fixed" && m !== "variable")
      throw new Error(`--modes: unknown mode "${m}"`);
    return m;
  });
  const strategies = list(args.measure).map((m): MeasureStrategy => {
    const found = MEASURE_STRATEGIES.find((s) => s === m);
    if (!found)
      throw new Error(
        `--measure: expected one of ${MEASURE_STRATEGIES.join(", ")}`,
      );
    return found;
  });

  const matrix: Scenario[] = [];
  for (const r of rows)
    for (const c of cols)
      for (const mode of modes)
        for (const measure of mode === "variable"
          ? strategies
          : (["shared"] as const))
          matrix.push({ lib: "gridwright", rows: r, cols: c, mode, measure });
  return matrix;
}

function list(value: string) {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseCount(value: string): number {
  const match = /^(\d+(?:\.\d+)?)([kKmM]?)$/.exec(value);
  if (!match) throw new Error(`--rows: can't read "${value}"`);
  const scale = { "": 1, k: 1e3, m: 1e6 }[match[2]!.toLowerCase()] ?? 1;
  return Math.round(Number(match[1]) * scale);
}

function positive(value: string, flag: string): number {
  const n = Number(value);
  if (!(n > 0))
    throw new Error(`${flag}: expected a positive number, got "${value}"`);
  return n;
}

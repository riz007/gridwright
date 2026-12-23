# @gridwright-js/bench

Private. Measures gridwright against its performance budgets (listed on the
[Benchmarks page](https://riz007.github.io/gridwright/benchmarks#budgets) of the docs) and writes a report you
can reproduce on your own machine.

```bash
pnpm bench                       # full matrix, ~6 minutes
```

```bash
pnpm bench --rows 100k --cols 50 --modes fixed --runs 1   # one scenario
```

```bash
pnpm bench --heap 60 --check     # add the leak check; exit 1 on a failed budget
```

```bash
pnpm bench --compare             # gridwright, AG Grid and TanStack, 100k rows
```

```bash
pnpm bench --rows 100k --cols 500 --axis x --pin 2   # sideways, with pinned columns
```

Results go to `bench-results/` at the repo root (ignored by git): a JSON file
and a markdown table per run, named by time and commit, plus `latest.md`.

## Options

| Flag             | Default          |                                                                               |
| ---------------- | ---------------- | ----------------------------------------------------------------------------- |
| `--rows`         | `10k,100k,1M`    | Row counts. `k` and `M` suffixes work.                                        |
| `--cols`         | `10,50`          | Column counts.                                                                |
| `--modes`        | `fixed,variable` | Row height mode.                                                              |
| `--lib`          | `gridwright`     | `gridwright`, `ag-grid`, `tanstack`, comma-separated.                         |
| `--compare`      | off              | All three libraries.                                                          |
| `--axis`         | `y`              | `x` scrolls sideways.                                                         |
| `--pin`          | `0`              | Columns pinned at each edge.                                                  |
| `--measure`      | `shared`         | Variable-row measuring strategy: `shared`, `per-row`, `rect`. See below.      |
| `--runs`         | `3`              | Fresh page loads per scenario.                                                |
| `--seconds`      | `5`              | Length of the scroll.                                                         |
| `--px`           | `80`             | Pixels scrolled per frame (about 4,800px/s at 60Hz, a quick flick).           |
| `--heap`         | off              | Seconds of scrolling for the heap check, run on the 100k×50 scenarios.        |
| `--check`        | off              | Exit non-zero if any budget fails.                                            |
| `--headed`       | off              | Run a visible browser. Frame timing then follows your display's refresh rate. |
| `--channel`      | `$PW_CHANNEL`    | Playwright browser channel, e.g. `chrome` for the installed Chrome.           |
| `--browser-path` |                  | A Chromium executable to use instead.                                         |

## How each number is taken

The runner stops if the browser isn't refreshing at about 60Hz. Chrome halves
its frame rate on a low battery, which would make every timing wrong.

The runner builds the scenario page with Vite in production mode (React's
development build is several times slower and would make every number
meaningless), serves it, and opens each run in a fresh browser context at
1280×800, device scale factor 1.

- **Mount** — from `root.render()` to the end of the first frame that paints
  a cell (`[role="gridcell"]`). Median of the runs.
- **Frame intervals** — the page scrolls the grid by `--px` every
  `requestAnimationFrame`, bouncing at the ends, and records the time between
  frames. Driving `scrollTop` directly rather than synthesizing wheel events
  keeps the workload identical from run to run. Intervals from all runs are
  pooled before taking percentiles.
- **On time** — frame intervals sit on multiples of the refresh interval, so
  raw milliseconds are misleading: a frame presented on time can measure
  16.9ms from timer jitter. The page measures the idle refresh interval first,
  and a frame counts as on time if it arrived within 1.5 refresh intervals.
  The "p95 < 16.7ms" budget is read as "at least 95% of frames on time"
  and "p99 < 33ms" as "at least 99% of frames missed at most one vsync".
- **Main thread per frame** — Chrome DevTools Protocol `Performance.getMetrics`
  task, script and layout durations over the scroll, divided by the frame
  count. This is the number to watch for regressions: it doesn't depend on the
  display's refresh rate, and it moves before frames start dropping.
- **Long frames** — Long Animation Frame entries (over 50ms) during the
  scroll.
- **Max elements** — `document.getElementsByTagName("*").length`, sampled
  every 10 frames. Counts the whole page, so it slightly overstates the grid.
- **Blank** — share of frames in which any of the sampled points across the
  viewport had no cell under it. Smooth scrolling over blank space isn't smooth.
- **Sort / filter** — from asking for the change to the end of the frame in
  which the first cell shows the new order. Sorts a numeric column; keeps rows
  whose name contains a word. The filter runs on a freshly loaded page.
- **Resize** — frame intervals while a column's width changes every frame.
  Judged like scrolling. Skipped, like sort and filter, with `--axis x`.
- **Heap** — `JSHeapUsedSize` after a forced GC: after mount, halfway
  through `--heap` seconds of scrolling, and at the end. The budget is the
  end/mount ratio. Read it together with **second-half growth** (end/halfway).
  gridwright's heap after mount is only about 2.3MB, so roughly 1MB of one-off
  warm-up already puts the ratio near 1.45×, and it stays there at 180s.
  Second-half growth separates the two cases: about 1.00× when the growth was
  warm-up, clearly above 1 for a leak. A leak injected on purpose (4KB kept
  per frame) showed 1.26× and failed the budget.

## Measuring strategies

`--measure` only affects variable-height scenarios:

- `shared` — one `ResizeObserver` watching every mounted row. This is what
  `useRowMeasurement` in @gridwright-js/react does.
- `per-row` — one `ResizeObserver` per row.
- `rect` — no observer; after every commit, read each row's
  `getBoundingClientRect()`. It can't see size changes that happen without a
  commit (late fonts, images), so it needs to be clearly faster to be worth
  that.

The two alternatives live in `src/adapters/measure-variants.ts` and follow the
shipped hook's structure exactly, so only the strategy differs.

## How the others are configured

Every library renders the same data from `src/data.ts` in the same page. The
adapters are short; read them in `src/adapters/`.

- **AG Grid Community 37** — row and column virtualization as shipped.
  `rowBuffer: 4` matches gridwright's overscan. Row animation is off, since it
  would delay the sorted rows on purpose, and so is data type inference.
  Measured rows use `autoHeight` on the one column with text of varying length.
- **TanStack Table 9 with TanStack Virtual 3** — row and column virtualizers
  with the same overscan as gridwright. TanStack has no keyboard navigation,
  focus handling or selection of its own, and the adapter adds none, so it is
  doing less work than the other two.
- **MUI X Data Grid** — left out. The free version always paginates, with at
  most 100 rows on a page, so it can't show these scenarios. The versions that
  can need a paid licence.

If you think a setup is unfair, open an issue or send a better adapter. A
rigged benchmark is worse than none.

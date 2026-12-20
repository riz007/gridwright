# Benchmarks

The repository includes a benchmark harness that measures gridwright against
its performance budgets on every scenario below. It builds a production page,
drives it with Playwright in Chrome, and writes a JSON report and a markdown
table you can reproduce:

```bash
git clone https://github.com/riz007/gridwright && cd gridwright
pnpm install
pnpm bench
```

How each number is taken is documented in the
[harness README](https://github.com/riz007/gridwright/tree/main/packages/bench#readme).

::: info Only gridwright so far
The harness is built to run other grids through the same scenarios (AG Grid
Community, TanStack Table with TanStack Virtual, MUI X Data Grid), and they
will be added with every configuration choice written down. Until then, these
numbers say whether gridwright meets its own budgets, not how it compares.
:::

## Results

Commit `27edbfb`, Chrome 159 headless, Apple M5, viewport 1280 × 800,
3 runs per scenario, scrolling 80px per frame for 5 seconds.

| Scenario                  | First render | Frames on time | Main thread per frame | Elements in the page |
| ------------------------- | -----------: | -------------: | --------------------: | -------------------: |
| 10k rows × 10 cols, fixed |      14.1 ms |           100% |                3.9 ms |                  386 |
| 10k × 10, measured rows   |      16.6 ms |           100% |                4.1 ms |                  375 |
| 10k × 50, fixed           |      13.8 ms |           100% |                3.7 ms |                  488 |
| 10k × 50, measured        |      15.0 ms |           100% |                3.9 ms |                  474 |
| 100k × 10, fixed          |      14.1 ms |           100% |                4.3 ms |                  386 |
| 100k × 10, measured       |      15.4 ms |           100% |                4.4 ms |                  375 |
| 100k × 50, fixed          |      13.5 ms |           100% |                3.7 ms |                  488 |
| 100k × 50, measured       |      18.4 ms |           100% |                3.7 ms |                  474 |
| 1M × 10, fixed            |      14.7 ms |          99.9% |                2.4 ms |                  397 |
| 1M × 10, measured         |      21.1 ms |           100% |                2.4 ms |                  375 |
| 1M × 50, fixed            |      15.4 ms |           100% |                2.4 ms |                  502 |
| 1M × 50, measured         |      20.8 ms |           100% |                2.7 ms |                  474 |

The page holds about the same number of elements at 10,000 rows as at a
million. That's the point of virtualization, and it's why first render
barely changes with the row count.

## Budgets

| Budget                         | Target                   | Result                                        |
| ------------------------------ | ------------------------ | --------------------------------------------- |
| First render, 100k × 50        | under 100 ms             | 13.5 ms fixed, 18.4 ms measured               |
| Scroll frames, 95th percentile | on time                  | 99.9–100% of frames on time in every scenario |
| Scroll frames, 99th percentile | at most one missed frame | met in every scenario                         |
| Elements in the page           | under 2,500              | 375–502                                       |
| Memory after 60 s of scrolling | under 1.5× after-mount   | 1.44×, flat from 60 s to 180 s                |
| Sort 100k rows                 | under 250 ms             | not built yet                                 |
| Column resize frame            | under 16.7 ms            | not built yet                                 |

"On time" means a frame arrived within one and a half refresh intervals.
Frame timings land on multiples of the display's refresh interval, so a frame
that was shown on time can measure 16.8 ms through timer jitter; comparing raw
milliseconds against 16.7 would fail it.

The memory figure needs context: after mounting, the grid uses only about
2.3 MB of JavaScript heap, so roughly 1 MB of one-off warm-up shows up as
1.44×. The harness also measures growth between the halfway point and the
end of the run. That was 1.00× here, where a leak injected on purpose to test
the harness showed 1.26×.

## Measuring row heights

Measured rows could be observed three ways: one `ResizeObserver` for every
row (what gridwright does), one observer per row, or reading
`getBoundingClientRect()` for each row after every render. All three were run
at 100k and 1M rows with 10 and 50 columns:

| Scenario  | Shared observer | Observer per row | Read after render |
| --------- | --------------: | ---------------: | ----------------: |
| 100k × 10 |          3.7 ms |           4.6 ms |            4.6 ms |
| 100k × 50 |          4.1 ms |           3.7 ms |            3.4 ms |
| 1M × 10   |          2.8 ms |           2.7 ms |            2.7 ms |
| 1M × 50   |          2.7 ms |           2.8 ms |            2.9 ms |

Main-thread time per frame. The order changes from one scenario to the next,
and the gaps are no larger than the difference between two runs of the same
scenario, so none of them is faster. gridwright keeps the shared observer
because it's one object, and because it notices rows that change size without
a re-render, which reading after each render can't.

## Caveats

- One machine, headless Chrome. Your hardware will give different absolute
  numbers; the harness is there so you can check.
- Scrolling is driven by setting `scrollTop` every frame, which is steadier
  than a real flick and makes runs comparable, but isn't identical to one.
- The 1M-row scenarios use less main-thread time per frame than 100k. Their
  rendering was checked to be correct (no blank rows, a new row under the
  viewport every frame), but the reason they're cheaper isn't understood yet.

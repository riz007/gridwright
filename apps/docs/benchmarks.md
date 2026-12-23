# Benchmarks

The repository includes a benchmark harness that measures gridwright against
its performance budgets on every scenario below. It builds a production page,
drives it with Playwright in Chromium, and writes a JSON report and a markdown
table you can reproduce:

```bash
git clone https://github.com/riz007/gridwright && cd gridwright
pnpm install
pnpm bench            # gridwright against its budgets
pnpm bench --compare  # with AG Grid and TanStack
```

How each number is taken is documented in the
[harness README](https://github.com/riz007/gridwright/tree/main/packages/bench#readme).

## Compared with other grids

100,000 rows in a 1280 × 800 viewport, the same data in every grid, 3 runs
each, scrolling 80px per frame for 3 seconds. Lower is better.

**First render, sort and filter**

| 100k rows × 50 columns | First render | Sort a numeric column | Filter by text |
| ---------------------- | -----------: | --------------------: | -------------: |
| gridwright             |      13.5 ms |                 25 ms |          19 ms |
| AG Grid Community 37   |      61.8 ms |                 89 ms |          34 ms |
| TanStack Table 9       |      49.3 ms |                 76 ms |          17 ms |

**Main-thread time per frame while scrolling**

| Scenario                       | gridwright | AG Grid | TanStack |
| ------------------------------ | ---------: | ------: | -------: |
| 100k × 10, fixed rows          |     3.0 ms |  2.4 ms |   5.2 ms |
| 100k × 50, fixed rows          |     3.4 ms |  2.4 ms |   4.6 ms |
| 100k × 10, measured rows       |     3.8 ms |  4.7 ms |   3.8 ms |
| 100k × 50, measured rows       |     3.3 ms |  4.8 ms |   3.8 ms |
| 100k × 500, sideways, 4 pinned |     3.1 ms |  2.9 ms |        – |

All three scroll smoothly: every frame was on time and none was blank, in every
scenario. So scrolling speed is not a reason to choose between them on a
machine like this one. AG Grid does the least work per frame when rows have a
fixed height. gridwright's clear lead is in first render and sorting.

Things to know before quoting these:

- gridwright and TanStack leave the data to you, while AG Grid builds a row
  model with many more features. Part of its first render pays for those.
- The TanStack setup has no keyboard navigation, focus handling or selection.
  You would add them, and their cost.
- MUI X Data Grid isn't here because its free version shows at most 100 rows
  at a time.

Every configuration choice is in the
[harness README](https://github.com/riz007/gridwright/tree/main/packages/bench#how-the-others-are-configured).
If one looks unfair to you, please
[open an issue](https://github.com/riz007/gridwright/issues).

## gridwright in detail

Version 1.0.0-beta.0, Chromium 159 headless, Apple M5, viewport 1280 × 800,
one run per scenario, scrolling 80px per frame for 3 seconds. Every frame was
on time in all of them. The comparison above ran on the same machine.

| Scenario            | First render | Main thread per frame |   Sort | Elements in the page |
| ------------------- | -----------: | --------------------: | -----: | -------------------: |
| 10k × 10, fixed     |      14.5 ms |                2.7 ms |  19 ms |                  388 |
| 10k × 10, measured  |      16.0 ms |                2.7 ms |  19 ms |                  366 |
| 10k × 50, fixed     |      14.5 ms |                3.4 ms |  18 ms |                  490 |
| 10k × 50, measured  |      14.1 ms |                3.2 ms |  19 ms |                  462 |
| 100k × 10, fixed    |      17.2 ms |                2.8 ms |  25 ms |                  388 |
| 100k × 10, measured |      14.0 ms |                2.9 ms |  32 ms |                  366 |
| 100k × 50, fixed    |      13.0 ms |                3.1 ms |  24 ms |                  490 |
| 100k × 50, measured |      15.8 ms |                3.4 ms |  31 ms |                  462 |
| 1M × 10, fixed      |      12.8 ms |                2.5 ms | 185 ms |                  399 |
| 1M × 10, measured   |      20.7 ms |                2.7 ms | 228 ms |                  377 |
| 1M × 50, fixed      |      13.4 ms |                3.0 ms | 182 ms |                  504 |
| 1M × 50, measured   |      21.0 ms |                2.9 ms | 226 ms |                  476 |

The page holds about the same number of elements at 10,000 rows as at a
million. That's the point of virtualization, and it's why first render
barely changes with the row count.

## Budgets

| Budget                         | Target                   | Result                                                                    |
| ------------------------------ | ------------------------ | ------------------------------------------------------------------------- |
| First render, 100k × 50        | under 100 ms             | 13 ms fixed, 16 ms measured                                               |
| Scroll frames, 95th percentile | on time                  | 100% of frames on time in every scenario                                  |
| Scroll frames, 99th percentile | at most one missed frame | met in every scenario                                                     |
| Elements in the page           | under 2,500              | 366–504                                                                   |
| Memory after 60 s of scrolling | under 1.5× after-mount   | 1.36×, no growth in the second half                                       |
| Sort 100k rows                 | under 250 ms             | 25 ms by number. By text it takes longer: about 115 ms for the sort alone |
| Column resize frame            | on time                  | 100% of frames on time                                                    |

"On time" means a frame arrived within one and a half refresh intervals.
Frame timings land on multiples of the display's refresh interval, so a frame
that was shown on time can measure 16.8 ms through timer jitter; comparing raw
milliseconds against 16.7 would fail it.

The memory figure needs context: after mounting, the grid uses only about
2.4 MB of JavaScript heap, so less than 1 MB of one-off warm-up shows up as
1.36×. The harness also measures growth between the halfway point and the
end of the run. That was 1.00× here, where a leak injected on purpose to test
the harness showed 1.26×.

## Measuring row heights

Measured rows could be observed three ways: one `ResizeObserver` for every
row (what gridwright does), one observer per row, or reading
`getBoundingClientRect()` for each row after every render. All three were run
at 100k and 1M rows with 10 and 50 columns, on version 0.1.0-alpha.0:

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
- The pages ran on battery power, which can lower the processor's speed. All
  three libraries were measured under the same conditions.

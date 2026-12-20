// Two alternatives to the shared ResizeObserver that @gridwright-js/react ships,
// kept here only to measure which way of observing rows is cheapest. Both
// follow the shipped hook's shape (a fresh ref callback per render) so the
// comparison is between measuring strategies and nothing else.

import type { GridInstance } from "@gridwright-js/core";
import {
  useCallback,
  useLayoutEffect,
  useState,
  type RefCallback,
  type RefObject,
} from "react";

type RowRef = (index: number) => RefCallback<HTMLElement>;

function compensate(
  grid: GridInstance,
  container: HTMLElement | null,
  delta: number,
) {
  if (delta === 0 || !container) return;
  container.scrollTop += delta;
  grid.setScroll({ top: container.scrollTop, left: container.scrollLeft });
}

/** One ResizeObserver per mounted row. */
export function usePerRowObservers(
  grid: GridInstance,
  container: RefObject<HTMLElement | null>,
): RowRef {
  return useCallback(
    (index: number): RefCallback<HTMLElement> =>
      (el) => {
        if (!el) return;
        const observer = new ResizeObserver(([entry]) => {
          if (!entry) return;
          const height =
            entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height;
          compensate(grid, container.current, grid.measureRow(index, height));
        });
        observer.observe(el);
        return () => observer.disconnect();
      },
    [grid, container],
  );
}

/**
 * No observer: after every commit, read each mounted row's height with
 * getBoundingClientRect. Misses size changes that happen without a React
 * commit (late fonts, images), which the observer strategies catch.
 */
export function useRectMeasurement(
  grid: GridInstance,
  container: RefObject<HTMLElement | null>,
): RowRef {
  const [rows] = useState(() => new Map<HTMLElement, number>());

  useLayoutEffect(() => {
    let delta = 0;
    for (const [el, index] of rows) {
      delta += grid.measureRow(index, el.getBoundingClientRect().height);
    }
    compensate(grid, container.current, delta);
  });

  return useCallback(
    (index: number): RefCallback<HTMLElement> =>
      (el) => {
        if (!el) return;
        rows.set(el, index);
        return () => {
          rows.delete(el);
        };
      },
    [rows],
  );
}

import type { GridInstance } from "@gridwright-js/core";
import { useCallback, useEffect, useState, type RefCallback } from "react";
import { getBridge } from "./dom-bridge";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

interface Measurer {
  observer: ResizeObserver | null;
  /** Mounted row elements and the row index each one renders. */
  rows: Map<Element, number>;
  /** One ref callback per row index, so re-renders don't detach and reattach rows. */
  refs: Map<number, RefCallback<HTMLElement>>;
}

/**
 * Returns a ref factory for rows whose height is only known once rendered
 * (`measureRows: true`). One ResizeObserver watches every mounted row; when a
 * row above the viewport changes size the scroll position is corrected in the
 * same frame so the content the user is looking at does not move.
 */
export function useRowMeasurement(
  grid: GridInstance,
): (index: number) => RefCallback<HTMLElement> {
  const bridge = getBridge(grid);
  const [m] = useState<Measurer>(() => ({
    observer: null,
    rows: new Map(),
    refs: new Map(),
  }));

  useEffect(() => {
    const ro = new ResizeObserver((entries) => {
      let compensation = 0;
      for (const entry of entries) {
        const index = m.rows.get(entry.target);
        if (index === undefined) continue;
        const height =
          entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height;
        compensation += grid.measureRow(index, height);
      }
      if (compensation !== 0 && bridge.container) {
        bridge.container.scrollTop += compensation;
        grid.setScroll({
          top: bridge.container.scrollTop,
          left: bridge.container.scrollLeft,
        });
      }
    });
    m.observer = ro;
    for (const el of m.rows.keys()) ro.observe(el);
    return () => {
      ro.disconnect();
      m.observer = null;
    };
  }, [grid, bridge, m]);

  // Drop cached refs for rows that are no longer mounted. Done after commit
  // rather than in the ref cleanup: with rows keyed by something other than
  // the index, one element can unmount while another mounts under the same
  // index and the same ref, and the cleanup would evict the live one.
  useIsomorphicLayoutEffect(() => {
    if (m.refs.size <= m.rows.size) return;
    const mounted = new Set(m.rows.values());
    for (const index of m.refs.keys()) {
      if (!mounted.has(index)) m.refs.delete(index);
    }
  });

  return useCallback(
    (index: number) => {
      let ref = m.refs.get(index);
      if (!ref) {
        ref = (el) => {
          if (!el) return;
          m.rows.set(el, index);
          m.observer?.observe(el);
          return () => {
            m.rows.delete(el);
            m.observer?.unobserve(el);
          };
        };
        m.refs.set(index, ref);
      }
      return ref;
    },
    [m],
  );
}

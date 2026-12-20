import type { GridInstance } from "@gridwright/core";
import { useCallback, useEffect, useState, type RefCallback } from "react";
import { getBridge } from "./dom-bridge";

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
  const [registry] = useState(() => new Map<Element, number>());
  const [observer, setObserver] = useState<ResizeObserver | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver((entries) => {
      let compensation = 0;
      for (const entry of entries) {
        const index = registry.get(entry.target);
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
    for (const el of registry.keys()) ro.observe(el);
    setObserver(ro);
    return () => ro.disconnect();
  }, [grid, bridge, registry]);

  return useCallback(
    (index: number): RefCallback<HTMLElement> =>
      (el) => {
        if (!el) return;
        registry.set(el, index);
        observer?.observe(el);
        return () => {
          registry.delete(el);
          observer?.unobserve(el);
        };
      },
    [registry, observer],
  );
}

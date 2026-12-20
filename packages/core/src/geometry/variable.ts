import { FenwickTree } from "./fenwick";
import type { GeometryEngine, IndexRange } from "./types";

export type SizeEstimate = number | ((index: number) => number);

/**
 * Geometry for items whose size is only known after they are rendered. Every
 * item starts at its estimate and is corrected by `setMeasuredSize`.
 */
export function createVariableGeometry(
  initialCount: number,
  estimate: SizeEstimate,
): GeometryEngine {
  const estimateAt = typeof estimate === "function" ? estimate : () => estimate;
  let tree = build(initialCount);

  function build(count: number, previous?: FenwickTree) {
    const sizes = new Float64Array(count);
    const kept = previous ? Math.min(previous.length, count) : 0;
    for (let i = 0; i < kept; i++) sizes[i] = previous!.get(i);
    for (let i = kept; i < count; i++) sizes[i] = estimateAt(i);
    return new FenwickTree(sizes);
  }

  const indexForOffset = (offset: number) => {
    if (tree.length === 0) return 0;
    return Math.min(tree.search(Math.max(0, offset)), tree.length - 1);
  };

  return {
    get count() {
      return tree.length;
    },
    getTotalSize: () => tree.total(),
    getOffsetForIndex: (index) => tree.prefix(Math.max(0, index)),
    getIndexForOffset: indexForOffset,
    getSize: (index) => tree.get(index),
    getRange(scrollOffset, viewportSize, overscan): IndexRange {
      const count = tree.length;
      if (count === 0 || viewportSize <= 0) return { start: 0, end: 0 };
      const first = indexForOffset(scrollOffset);
      // Every item that starts strictly before the bottom edge is visible.
      const last = Math.max(
        first + 1,
        Math.min(count, tree.search(scrollOffset + viewportSize, true) + 1),
      );
      return {
        start: Math.max(0, first - overscan),
        end: Math.min(count, last + overscan),
      };
    },
    setMeasuredSize(index, size, scrollOffset) {
      if (index < 0 || index >= tree.length) return { scrollCompensation: 0 };
      const start = tree.prefix(index);
      const delta = tree.set(index, size);
      // An item that starts above the scroll position pushes everything the
      // user is looking at; give the delta back so the caller can undo it.
      return { scrollCompensation: start < scrollOffset ? delta : 0 };
    },
    setCount(count) {
      if (count !== tree.length) tree = build(count, tree);
    },
  };
}

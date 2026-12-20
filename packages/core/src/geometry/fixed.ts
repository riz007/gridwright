import type { GeometryEngine, IndexRange } from "./types";

export function createFixedGeometry(
  initialCount: number,
  itemSize: number,
): GeometryEngine {
  if (!(itemSize > 0))
    throw new RangeError(`itemSize must be positive, got ${itemSize}`);
  let count = initialCount;

  const indexForOffset = (offset: number) => {
    if (count === 0) return 0;
    return clamp(Math.floor(offset / itemSize), 0, count - 1);
  };

  return {
    get count() {
      return count;
    },
    getTotalSize: () => count * itemSize,
    getOffsetForIndex: (index) => clamp(index, 0, count) * itemSize,
    getIndexForOffset: indexForOffset,
    getSize: () => itemSize,
    getRange(scrollOffset, viewportSize, overscan): IndexRange {
      if (count === 0 || viewportSize <= 0) return { start: 0, end: 0 };
      const first = indexForOffset(scrollOffset);
      const last = clamp(
        Math.ceil((scrollOffset + viewportSize) / itemSize),
        first + 1,
        count,
      );
      return {
        start: Math.max(0, first - overscan),
        end: Math.min(count, last + overscan),
      };
    },
    // Fixed mode never changes size; measurement is a no-op so callers can
    // treat both engines the same.
    setMeasuredSize: () => ({ scrollCompensation: 0 }),
    setCount(next) {
      count = next;
    },
  };
}

function clamp(value: number, min: number, max: number) {
  return value < min ? min : value > max ? max : value;
}

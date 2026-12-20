export interface IndexRange {
  /** First index, inclusive. */
  start: number;
  /** Last index, exclusive. `start === end` means nothing is in range. */
  end: number;
}

export interface GeometryEngine {
  readonly count: number;
  getTotalSize(): number;
  getRange(
    scrollOffset: number,
    viewportSize: number,
    overscan: number,
  ): IndexRange;
  getOffsetForIndex(index: number): number;
  getIndexForOffset(offset: number): number;
  getSize(index: number): number;
  /**
   * Record a measured size. `scrollOffset` is the current scroll position on
   * this axis; when the item starts above it the returned compensation must be
   * added to the scroll position in the same frame, or visible content jumps.
   */
  setMeasuredSize(
    index: number,
    size: number,
    scrollOffset: number,
  ): { scrollCompensation: number };
  setCount(count: number): void;
}

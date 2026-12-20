/**
 * Browsers stop honouring element heights somewhere past ~17.8M px (Firefox)
 * and ~33.5M px (Chromium). Stay well below the lower of the two.
 */
export const MAX_SCROLL_SIZE = 15_000_000;

/**
 * Maps between the browser's physical scroll position and the virtual offset
 * in the geometry engine. Below the ceiling the factor is exactly 1 and every
 * function is the identity.
 */
export interface ScrollScale {
  readonly factor: number;
  /** Size to give the scroll spacer element. */
  readonly scrollSize: number;
  toVirtual(physicalOffset: number): number;
  toPhysical(virtualOffset: number): number;
  /**
   * Where to place an item, in physical pixels, given where the container is
   * currently scrolled. Items keep their true spacing relative to each other;
   * only the scroll position itself is compressed.
   */
  getRenderOffset(itemStart: number, physicalScroll: number): number;
}

export function createScrollScale(
  totalSize: number,
  viewportSize: number,
  maxSize = MAX_SCROLL_SIZE,
): ScrollScale {
  if (totalSize <= maxSize) {
    return {
      factor: 1,
      scrollSize: totalSize,
      toVirtual: (offset) => offset,
      toPhysical: (offset) => offset,
      getRenderOffset: (itemStart) => itemStart,
    };
  }

  // Scale the scrollable distance, not the whole size, so the last item lands
  // exactly at the bottom when the scrollbar is at its end.
  const virtualRange = Math.max(0, totalSize - viewportSize);
  const physicalRange = Math.max(1, maxSize - viewportSize);
  const factor = virtualRange / physicalRange;
  const toVirtual = (offset: number) => offset * factor;

  return {
    factor,
    scrollSize: maxSize,
    toVirtual,
    toPhysical: (offset) => offset / factor,
    getRenderOffset: (itemStart, physicalScroll) =>
      physicalScroll + (itemStart - toVirtual(physicalScroll)),
  };
}

// What the scenario page exposes on `window` for the runner to call.

export interface ScrollOptions {
  seconds: number;
  pxPerFrame: number;
}

export interface ScrollSample {
  /** Median frame interval while idle, measured just before scrolling. */
  vsyncMs: number;
  /** requestAnimationFrame-to-requestAnimationFrame intervals while scrolling. */
  intervals: number[];
  /** Durations of Long Animation Frames (>50ms) seen during the scroll. */
  longFrames: number[];
  maxElements: number;
  distancePx: number;
}

export interface BenchApi {
  /** From `root.render()` to the first painted frame that contains cells. */
  mountMs: number;
  elementCount(): number;
  scroll(options: ScrollOptions): Promise<ScrollSample>;
}

declare global {
  interface Window {
    __bench?: BenchApi;
    __benchError?: string;
  }
}

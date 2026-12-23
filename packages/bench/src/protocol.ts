// What the scenario page exposes on `window` for the runner to call.

export interface ScrollOptions {
  seconds: number;
  pxPerFrame: number;
  axis: "x" | "y";
}

export interface ScrollSample {
  /** Median frame interval while idle, measured just before scrolling. */
  vsyncMs: number;
  /** requestAnimationFrame-to-requestAnimationFrame intervals while scrolling. */
  intervals: number[];
  /** Durations of Long Animation Frames (>50ms) seen during the scroll. */
  longFrames: number[];
  /**
   * Frames in which part of the visible body had no cell painted: the grid
   * scrolled and its rows hadn't caught up.
   */
  blankFrames: number;
  maxElements: number;
  distancePx: number;
}

export interface BenchApi {
  /** From `root.render()` to the first painted frame that contains cells. */
  mountMs: number;
  elementCount(): number;
  scroll(options: ScrollOptions): Promise<ScrollSample>;
  /** From the call to the first painted frame showing the new order. */
  sort(): Promise<number>;
  filter(): Promise<number>;
  /** Changes a column's width every frame, like a drag. */
  resize(seconds: number): Promise<{ vsyncMs: number; intervals: number[] }>;
}

declare global {
  interface Window {
    __bench?: BenchApi;
    __benchError?: string;
  }
}

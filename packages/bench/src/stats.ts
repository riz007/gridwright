import type { ScrollSample } from "./protocol";

/** Nearest-rank percentile; `p` in [0, 100]. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1]!;
}

export const median = (values: readonly number[]) => percentile(values, 50);

export interface FrameSummary {
  vsyncMs: number;
  frames: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  /** Share of frames that made their vsync (interval under 1.5 vsyncs). */
  onTime: number;
  /** Share of frames that missed at most one vsync (interval under 2.5 vsyncs). */
  withinOneMiss: number;
  longFrames: number;
}

/**
 * rAF intervals cluster on multiples of the display's refresh interval, so a
 * frame either made its vsync or it didn't. Classifying by vsync rather than
 * comparing raw milliseconds to 16.7 keeps timer jitter from failing a frame
 * that was in fact presented on time.
 */
export function summarizeFrames(sample: ScrollSample): FrameSummary {
  const { intervals, vsyncMs } = sample;
  const share = (limit: number) =>
    intervals.length === 0
      ? Number.NaN
      : intervals.filter((ms) => ms < limit * vsyncMs).length /
        intervals.length;
  return {
    vsyncMs,
    frames: intervals.length,
    p50: percentile(intervals, 50),
    p95: percentile(intervals, 95),
    p99: percentile(intervals, 99),
    max: Math.max(...intervals),
    onTime: share(1.5),
    withinOneMiss: share(2.5),
    longFrames: sample.longFrames.length,
  };
}

/** Share of frames that arrived within 1.5 refresh intervals, over all runs. */
export function onTimeShare(
  runs: readonly { vsyncMs: number; intervals: readonly number[] }[],
): number {
  let frames = 0;
  let onTime = 0;
  for (const { vsyncMs, intervals } of runs) {
    frames += intervals.length;
    onTime += intervals.filter((ms) => ms < vsyncMs * 1.5).length;
  }
  return onTime / frames;
}

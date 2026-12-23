import { describe, expect, it } from "vitest";
import { onTimeShare, percentile, summarizeFrames } from "./stats";

describe("percentile", () => {
  it("uses nearest rank, so the result is always a measured value", () => {
    const values = [5, 1, 4, 2, 3];
    expect(percentile(values, 0)).toBe(1);
    expect(percentile(values, 50)).toBe(3);
    expect(percentile(values, 95)).toBe(5);
    expect(percentile(values, 100)).toBe(5);
  });

  it("is NaN for no data rather than a misleading zero", () => {
    expect(percentile([], 95)).toBeNaN();
  });
});

describe("summarizeFrames", () => {
  const sample = (intervals: number[], vsyncMs = 16.7) => ({
    vsyncMs,
    intervals,
    longFrames: [],
    blankFrames: 0,
    maxElements: 0,
    distancePx: 0,
  });

  it("counts a frame with timer jitter above 16.7ms as on time", () => {
    const summary = summarizeFrames(sample([16.6, 16.8, 17.1, 16.5]));
    expect(summary.p95).toBeGreaterThan(16.7);
    expect(summary.onTime).toBe(1);
  });

  it("separates one missed vsync from several", () => {
    const summary = summarizeFrames(sample([16.7, 16.7, 33.4, 50.1]));
    expect(summary.onTime).toBe(0.5);
    expect(summary.withinOneMiss).toBe(0.75);
  });

  it("classifies against the measured refresh rate, not a fixed 60Hz", () => {
    // At 120Hz a 16.7ms interval is a dropped frame.
    const summary = summarizeFrames(sample([8.3, 8.4, 16.7, 8.3], 8.33));
    expect(summary.onTime).toBe(0.75);
  });
});

describe("onTimeShare", () => {
  it("weighs runs by their frames and judges each by its own refresh rate", () => {
    const share = onTimeShare([
      { vsyncMs: 16.7, intervals: [16.7, 16.8, 33.4] },
      { vsyncMs: 8.3, intervals: [16.7] },
    ]);
    expect(share).toBe(0.5);
  });
});

import { describe, expect, it } from "vitest";
import { createScrollScale } from "./scale";

describe("createScrollScale", () => {
  it("is the identity below the ceiling", () => {
    const scale = createScrollScale(3_200_000, 600);
    expect(scale.factor).toBe(1);
    expect(scale.scrollSize).toBe(3_200_000);
    expect(scale.toVirtual(12345)).toBe(12345);
    expect(scale.getRenderOffset(500, 999)).toBe(500);
  });

  it("compresses scroll distance above the ceiling", () => {
    // 1M rows at 40px: 40M px, more than any browser will lay out.
    const total = 40_000_000;
    const viewport = 600;
    const scale = createScrollScale(total, viewport, 10_000_000);
    expect(scale.scrollSize).toBe(10_000_000);

    const maxPhysical = 10_000_000 - viewport;
    expect(scale.toVirtual(0)).toBe(0);
    expect(scale.toVirtual(maxPhysical)).toBeCloseTo(total - viewport);
    expect(scale.toPhysical(scale.toVirtual(1234))).toBeCloseTo(1234);
  });

  it("keeps items in true relative positions around the viewport", () => {
    const scale = createScrollScale(40_000_000, 600, 10_000_000);
    const physical = 5_000_000;
    const virtual = scale.toVirtual(physical);
    // The item at the virtual scroll position renders at the physical one.
    expect(scale.getRenderOffset(virtual, physical)).toBeCloseTo(physical);
    // An item 40px further down renders 40px further down.
    expect(
      scale.getRenderOffset(virtual + 40, physical) -
        scale.getRenderOffset(virtual, physical),
    ).toBeCloseTo(40);
  });
});

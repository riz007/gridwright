import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FenwickTree } from "./fenwick";

// The obvious O(n) implementation the tree has to agree with.
const naivePrefix = (sizes: number[], end: number) =>
  sizes.slice(0, end).reduce((a, b) => a + b, 0);
const naiveSearch = (sizes: number[], target: number, strict: boolean) => {
  let k = 0;
  while (
    k < sizes.length &&
    (strict
      ? naivePrefix(sizes, k + 1) < target
      : naivePrefix(sizes, k + 1) <= target)
  )
    k++;
  return k;
};

const sizes = fc.array(fc.integer({ min: 0, max: 200 }), {
  minLength: 0,
  maxLength: 300,
});

describe("FenwickTree", () => {
  it("matches a naive prefix sum after arbitrary updates", () => {
    fc.assert(
      fc.property(
        sizes,
        fc.array(fc.tuple(fc.nat(), fc.integer({ min: 0, max: 200 })), {
          maxLength: 50,
        }),
        (initial, updates) => {
          const tree = new FenwickTree(initial);
          const reference = [...initial];
          for (const [i, size] of updates) {
            if (reference.length === 0) break;
            const index = i % reference.length;
            tree.set(index, size);
            reference[index] = size;
          }
          for (let end = 0; end <= reference.length; end++) {
            expect(tree.prefix(end)).toBe(naivePrefix(reference, end));
          }
          expect(tree.toArray()).toEqual(reference);
        },
      ),
    );
  });

  it("search agrees with a linear scan, including zero-size items", () => {
    fc.assert(
      fc.property(
        sizes,
        fc.integer({ min: -10, max: 70_000 }),
        fc.boolean(),
        (initial, target, strict) => {
          const tree = new FenwickTree(initial);
          expect(tree.search(target, strict)).toBe(
            naiveSearch(initial, target, strict),
          );
        },
      ),
    );
  });

  it("set returns the delta and ignores no-op writes", () => {
    const tree = new FenwickTree([10, 20, 30]);
    expect(tree.set(1, 25)).toBe(5);
    expect(tree.set(1, 25)).toBe(0);
    expect(tree.total()).toBe(65);
  });

  it("handles an empty tree", () => {
    const tree = new FenwickTree([]);
    expect(tree.total()).toBe(0);
    expect(tree.search(100)).toBe(0);
  });
});

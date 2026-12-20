/**
 * Binary indexed tree over item sizes. Prefix sums and offset lookups are both
 * O(log n) and nothing allocates after construction, which is what makes it
 * usable inside a scroll handler.
 *
 * Indices are 0-based at the API; the tree itself is 1-based internally.
 */
export class FenwickTree {
  private readonly tree: Float64Array;
  private readonly sizes: Float64Array;
  private readonly highBit: number;
  readonly length: number;

  constructor(sizes: ArrayLike<number>) {
    const n = sizes.length;
    this.length = n;
    this.sizes = Float64Array.from(sizes);
    this.tree = new Float64Array(n + 1);
    // O(n) build: push each node's total into its parent once.
    for (let i = 1; i <= n; i++) {
      this.tree[i]! += this.sizes[i - 1]!;
      const parent = i + (i & -i);
      if (parent <= n) this.tree[parent]! += this.tree[i]!;
    }
    let bit = 1;
    while (bit * 2 <= n) bit *= 2;
    this.highBit = n === 0 ? 0 : bit;
  }

  get(index: number): number {
    return this.sizes[index]!;
  }

  set(index: number, size: number): number {
    const delta = size - this.sizes[index]!;
    if (delta === 0) return 0;
    this.sizes[index] = size;
    for (let i = index + 1; i <= this.length; i += i & -i)
      this.tree[i]! += delta;
    return delta;
  }

  /** Sum of sizes in [0, end). */
  prefix(end: number): number {
    let sum = 0;
    for (let i = Math.min(end, this.length); i > 0; i -= i & -i)
      sum += this.tree[i]!;
    return sum;
  }

  total(): number {
    return this.prefix(this.length);
  }

  /**
   * Largest k in [0, length] with prefix(k) <= target (or < target when
   * `strict`). For a non-strict search that is the index of the item whose
   * extent contains `target`, or `length` if target is past the end.
   */
  search(target: number, strict = false): number {
    let pos = 0;
    let remaining = target;
    for (let step = this.highBit; step > 0; step >>= 1) {
      const next = pos + step;
      if (next > this.length) continue;
      const node = this.tree[next]!;
      if (strict ? node < remaining : node <= remaining) {
        pos = next;
        remaining -= node;
      }
    }
    return pos;
  }

  toArray(): number[] {
    return Array.from(this.sizes);
  }
}

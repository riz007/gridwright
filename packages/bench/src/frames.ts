import type { ScrollOptions, ScrollSample } from "./protocol";

const nextFrame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** Resolves after the first frame that paints at least one grid cell. */
export function firstPaintWithCells(): Promise<number> {
  return new Promise((resolve) => {
    const check = () => {
      if (!document.querySelector('[role="gridcell"]')) {
        requestAnimationFrame(check);
        return;
      }
      // We're inside the rAF of the frame that will paint the cells. A task
      // posted now runs once that frame's rendering is done.
      endOfFrame().then(resolve);
    };
    requestAnimationFrame(check);
  });
}

async function idleFrameInterval(frames: number): Promise<number> {
  const intervals: number[] = [];
  let last = await nextFrame();
  for (let i = 0; i < frames; i++) {
    const now = await nextFrame();
    intervals.push(now - last);
    last = now;
  }
  intervals.sort((a, b) => a - b);
  return intervals[intervals.length >> 1] ?? 16.7;
}

const AXES = {
  y: ["scrollTop", "scrollHeight", "clientHeight"],
  x: ["scrollLeft", "scrollWidth", "clientWidth"],
} as const;

const cellAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest('[role="gridcell"]') ?? null;

/** Near the top, middle and bottom of the visible body. */
function samplePoints(scroller: HTMLElement): [x: number, y: number][] {
  const { left, top, width } = scroller.getBoundingClientRect();
  return [0.15, 0.5, 0.92].map((share) => [
    left + width / 2,
    top + scroller.clientHeight * share,
  ]);
}

/**
 * Time from `action` to the end of the first frame in which the top-left cell
 * shows something else. Works the same for any grid, sync or async.
 */
export async function untilFirstCellChanges(
  scroller: HTMLElement,
  action: () => void,
): Promise<number> {
  scroller.scrollTop = 0;
  scroller.scrollLeft = 0;
  await nextFrame();
  await nextFrame();
  const { left, top } = scroller.getBoundingClientRect();
  const read = () => cellAt(left + 20, top + 60)?.textContent;
  const before = read();
  if (!before) throw new Error("No cell at the top left");

  const start = performance.now();
  action();
  while (performance.now() - start < 30_000) {
    await nextFrame();
    const now = read();
    // Seen in this frame's rAF, so this frame is the one that paints it.
    if (now && now !== before) return (await endOfFrame()) - start;
  }
  throw new Error("The first cell never changed");
}

function endOfFrame(): Promise<number> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve(performance.now());
    channel.port2.postMessage(null);
  });
}

/** Sets a new column width every frame, sweeping back and forth. */
export async function sampleResize(
  setWidth: (width: number) => void,
  seconds: number,
) {
  const vsyncMs = await idleFrameInterval(30);
  const intervals: number[] = [];
  let last = await nextFrame();
  const end = last + seconds * 1000;
  for (let frame = 0; last < end; frame++) {
    setWidth(120 + Math.abs((frame % 60) - 30) * 4);
    const now = await nextFrame();
    intervals.push(now - last);
    last = now;
  }
  return { vsyncMs, intervals };
}

/**
 * Scrolls `scroller` by a fixed distance every frame, bouncing off the ends,
 * and records frame intervals. Driving scrollTop from rAF (rather than wheel
 * events) keeps the workload identical across runs and libraries.
 */
export async function sampleScroll(
  scroller: HTMLElement,
  { seconds, pxPerFrame, axis }: ScrollOptions,
): Promise<ScrollSample> {
  const vsyncMs = await idleFrameInterval(30);

  const longFrames: number[] = [];
  const observer = PerformanceObserver.supportedEntryTypes.includes(
    "long-animation-frame",
  )
    ? new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longFrames.push(entry.duration);
      })
    : undefined;
  observer?.observe({ type: "long-animation-frame" });

  const intervals: number[] = [];
  const [position, size, client] = AXES[axis];
  const points = samplePoints(scroller);
  let blankFrames = 0;
  let maxElements = elementCount();
  let distancePx = 0;
  let direction = 1;
  let frame = 0;

  let last = await nextFrame();
  const end = last + seconds * 1000;
  while (last < end) {
    // Layout is clean here, so this sees what the last frame painted.
    if (points.some(([x, y]) => !cellAt(x, y))) blankFrames++;
    const max = scroller[size] - scroller[client];
    const before = scroller[position];
    // Within a pixel of the end: a scaled scrollTop can stop just short of it.
    if (before >= max - 1) direction = -1;
    else if (before <= 0) direction = 1;
    scroller[position] = before + direction * pxPerFrame;
    distancePx += Math.abs(scroller[position] - before);

    const now = await nextFrame();
    intervals.push(now - last);
    last = now;
    if (++frame % 10 === 0) maxElements = Math.max(maxElements, elementCount());
  }

  // Entries for the last frames are delivered asynchronously.
  await nextFrame();
  observer?.disconnect();
  return {
    vsyncMs,
    intervals,
    longFrames,
    blankFrames,
    maxElements,
    distancePx,
  };
}

export const elementCount = () => document.getElementsByTagName("*").length;

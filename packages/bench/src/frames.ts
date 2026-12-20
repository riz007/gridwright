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
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve(performance.now());
      channel.port2.postMessage(null);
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

/**
 * Scrolls `scroller` by a fixed distance every frame, bouncing off the ends,
 * and records frame intervals. Driving scrollTop from rAF (rather than wheel
 * events) keeps the workload identical across runs and libraries.
 */
export async function sampleScroll(
  scroller: HTMLElement,
  { seconds, pxPerFrame }: ScrollOptions,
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
  let maxElements = elementCount();
  let distancePx = 0;
  let direction = 1;
  let frame = 0;

  let last = await nextFrame();
  const end = last + seconds * 1000;
  while (last < end) {
    const max = scroller.scrollHeight - scroller.clientHeight;
    if (scroller.scrollTop >= max) direction = -1;
    else if (scroller.scrollTop <= 0) direction = 1;
    const before = scroller.scrollTop;
    scroller.scrollTop = before + direction * pxPerFrame;
    distancePx += Math.abs(scroller.scrollTop - before);

    const now = await nextFrame();
    intervals.push(now - last);
    last = now;
    if (++frame % 10 === 0) maxElements = Math.max(maxElements, elementCount());
  }

  // Entries for the last frames are delivered asynchronously.
  await nextFrame();
  observer?.disconnect();
  return { vsyncMs, intervals, longFrames, maxElements, distancePx };
}

export const elementCount = () => document.getElementsByTagName("*").length;

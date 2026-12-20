import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useGrid } from "./use-grid";
import { useRowMeasurement } from "./use-row-measurement";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const calls = { observe: [] as Element[], unobserve: [] as Element[] };

class FakeResizeObserver {
  observe(el: Element) {
    calls.observe.push(el);
  }
  unobserve(el: Element) {
    calls.unobserve.push(el);
  }
  disconnect() {}
}

function Rows({ indices, tick }: { indices: number[]; tick: number }) {
  const grid = useGrid({
    rowCount: 1000,
    columnCount: 1,
    rowHeight: 30,
    columnWidth: 100,
    measureRows: true,
  });
  const measure = useRowMeasurement(grid);
  return (
    <div data-tick={tick}>
      {indices.map((i) => (
        <div key={i} data-row={i} ref={measure(i)} />
      ))}
    </div>
  );
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  calls.observe = [];
  calls.unobserve = [];
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const row = (i: number) => container.querySelector(`[data-row="${i}"]`)!;

// Re-observing a row queues a fresh notification for it. When the re-render
// happens inside the observer's own callback (a measurement changed the
// layout), Chrome can't deliver those in the same frame and fires
// "ResizeObserver loop completed with undelivered notifications".
it("re-rendering does not unobserve and re-observe rows that stay mounted", () => {
  act(() => root.render(<Rows indices={[0, 1, 2]} tick={0} />));
  const observedAfterMount = calls.observe.length;

  act(() => root.render(<Rows indices={[0, 1, 2]} tick={1} />));
  act(() => root.render(<Rows indices={[0, 1, 2]} tick={2} />));

  expect(calls.unobserve).toEqual([]);
  expect(calls.observe).toHaveLength(observedAfterMount);
});

it("observes rows that scroll in and releases rows that scroll out", () => {
  act(() => root.render(<Rows indices={[0, 1, 2]} tick={0} />));
  const leaving = row(0);

  act(() => root.render(<Rows indices={[1, 2, 3]} tick={1} />));

  expect(calls.unobserve).toEqual([leaving]);
  expect(calls.observe).toContain(row(3));
});

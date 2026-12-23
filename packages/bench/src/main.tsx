import { createRoot } from "react-dom/client";
import { adapters } from "./adapters";
import type { GridControls } from "./adapters";
import {
  elementCount,
  firstPaintWithCells,
  sampleResize,
  sampleScroll,
  untilFirstCellChanges,
} from "./frames";
import { scenarioFromQuery } from "./scenario";
import "./protocol";

// No StrictMode: it only affects development builds, and the runner always
// measures a production build.

async function main() {
  const scenario = scenarioFromQuery(location.search);
  const { Grid, scroller } = await adapters[scenario.lib]();
  const root = document.getElementById("root")!;
  const ready = Promise.withResolvers<GridControls>();

  const start = performance.now();
  createRoot(root).render(<Grid scenario={scenario} onReady={ready.resolve} />);
  const painted = await firstPaintWithCells();
  const controls = await ready.promise;

  window.__bench = {
    mountMs: painted - start,
    elementCount,
    scroll: (options) => sampleScroll(scroller(), options),
    sort: () => untilFirstCellChanges(scroller(), controls.sort),
    filter: () => untilFirstCellChanges(scroller(), controls.filter),
    resize: (seconds) => sampleResize(controls.setWidth, seconds),
  };
}

main().catch((error: unknown) => {
  window.__benchError = String(error);
  throw error;
});

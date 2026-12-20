import { createRoot } from "react-dom/client";
import { adapters } from "./adapters";
import { elementCount, firstPaintWithCells, sampleScroll } from "./frames";
import { scenarioFromQuery } from "./scenario";
import "./protocol";

// No StrictMode: it only affects development builds, and the runner always
// measures a production build.

async function main() {
  const scenario = scenarioFromQuery(location.search);
  const adapter = adapters[scenario.lib];
  const root = document.getElementById("root")!;

  const start = performance.now();
  createRoot(root).render(<adapter.Grid scenario={scenario} />);
  const painted = await firstPaintWithCells();

  window.__bench = {
    mountMs: painted - start,
    elementCount,
    scroll: (options) => sampleScroll(adapter.scroller(), options),
  };
}

main().catch((error: unknown) => {
  window.__benchError = String(error);
  throw error;
});

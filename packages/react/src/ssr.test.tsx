import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useColumnVirtualizer, useGrid, useRowVirtualizer } from "./use-grid";
import { useGridNavigation } from "./use-grid-navigation";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no layout, so give it the one API the bindings touch.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function TestGrid() {
  const grid = useGrid({
    rowCount: 100_000,
    columnCount: 20,
    rowHeight: 30,
    columnWidth: 100,
    initialViewport: { width: 500, height: 300 },
    overscanRows: 0,
    overscanColumns: 0,
  });
  const rows = useRowVirtualizer(grid);
  const columns = useColumnVirtualizer(grid);
  const nav = useGridNavigation(grid);
  return (
    <div {...nav.gridProps} aria-label="test">
      <div {...nav.bodyGroupProps}>
        {rows.map((row) => (
          <div key={row.index} {...nav.getRowProps(row.index)}>
            {columns.map((col) => (
              <div
                key={col.index}
                {...nav.getCellProps({ row: row.index, col: col.index })}
              >
                {row.index}-{col.index}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

describe("server rendering", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("emits the same first window on every render", () => {
    const html = renderToString(<TestGrid />);
    expect(renderToString(<TestGrid />)).toBe(html);
    // 300px / 30px = 10 rows, 500px / 100px = 5 columns.
    expect(html.match(/role="row"/g)).toHaveLength(10);
    expect(html.match(/role="gridcell"/g)).toHaveLength(50);
    expect(html).toContain('aria-rowcount="100001"');
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
  });

  it("hydrates without a mismatch", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<TestGrid />);
    document.body.append(container);

    const onRecoverableError = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await act(async () => {
      hydrateRoot(container, <TestGrid />, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

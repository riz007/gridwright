import { countCells, type GridInstance } from "@gridwright-js/core";
import { useCallback, useState, type HTMLAttributes } from "react";
import { createAnnouncer } from "./announcer";
import { getBridge } from "./dom-bridge";
import { defaultMessages, type GridMessages } from "./messages";
import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

export interface AnnouncementsOptions {
  /** Replace any of the built-in messages, e.g. to translate them. */
  messages?: Partial<GridMessages>;
}

export interface Announcements {
  /**
   * Spread on an empty, visually hidden element outside the grid container.
   * Don't use `display: none`; screen readers skip it.
   */
  regionProps: HTMLAttributes<HTMLElement>;
  /** Say something of your own, under the same rate limit. */
  announce(message: string): void;
}

/**
 * A polite live region that speaks selection size, sorting, edits, and column
 * moves and resizes: things a screen-reader user can't tell from focus alone.
 */
export function useAnnouncements(
  grid: GridInstance,
  { messages }: AnnouncementsOptions = {},
): Announcements {
  const bridge = getBridge(grid);
  const [text, setText] = useState("");
  const [announcer] = useState(() =>
    createAnnouncer((message) =>
      // Setting a live region to the text it already has says nothing, so a
      // repeated message is made to differ by an invisible character.
      setText((current) =>
        current === message ? `${message}\u00a0` : message,
      ),
    ),
  );

  useIsomorphicLayoutEffect(() => {
    const dictionary = { ...defaultMessages, ...messages };
    bridge.announce = (message) => announcer.announce(message(dictionary));

    let previous = grid.getState();
    let previousCount = countCells(previous.selection);
    const unsubscribe = grid.subscribe(() => {
      const state = grid.getState();
      if (state.selection === previous.selection) return;
      const count = countCells(state.selection);
      // A single selected cell is news only when a range shrank to it.
      // Otherwise focus moved there and the screen reader reads the cell.
      const shrank =
        count === 1 && previousCount > 1 && state.active === previous.active;
      if (count > 1 || shrank) announcer.announce(dictionary.selection(count));
      previous = state;
      previousCount = count;
    });
    return () => {
      unsubscribe();
      bridge.announce = null;
    };
  }, [grid, bridge, announcer, messages]);

  useIsomorphicLayoutEffect(() => () => announcer.dispose(), [announcer]);

  return {
    regionProps: {
      role: "status",
      "aria-live": "polite",
      "aria-atomic": true,
      children: text,
    },
    announce: useCallback(
      (message: string) => announcer.announce(message),
      [announcer],
    ),
  };
}

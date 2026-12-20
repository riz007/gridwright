import { useEffect, useLayoutEffect } from "react";

// Measurement and scroll binding only make sense in a browser. On the server
// this degrades to a (never-run) useEffect.
export const useIsomorphicLayoutEffect =
  typeof document === "undefined" ? useEffect : useLayoutEffect;

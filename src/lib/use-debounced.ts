/**
 * @file use-debounced.ts
 * @description Delays a changing value, so typing in a search box sends one request, not one per
 * key.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin
 */

import { useEffect, useState } from "react";

/**
 * Returns the value once it has stopped changing.
 * @param value - The changing value.
 * @param delayMs - How long it must stay the same.
 * @returns The settled value.
 */
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

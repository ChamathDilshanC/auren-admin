/**
 * @file use-resource.ts
 * @description Minimal client-side data hook for the admin pages: loads once per key, exposes
 * loading/error state, a reload function and a local setter for optimistic updates. Responses
 * for an earlier key, or arriving after unmount, are ignored. The last loaded value stays
 * readable while another key loads, so a filter change does not blank the page.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin
 */

import { useCallback, useEffect, useEffectEvent, useState } from "react";

interface Settled<T> {
  key: string;
  version: number;
  data?: T;
  error?: unknown;
}

/** State and controls returned by {@link useResource}. */
export interface Resource<T> {
  /** Last value loaded for the current key (kept while reloading the same key). */
  data: T | undefined;
  /** Last value loaded for any key: what to show dimmed while a new key loads. */
  latest: T | undefined;
  /** Error of the latest load, if it failed. */
  error: unknown;
  /** True until the latest load for the current key settles. */
  loading: boolean;
  /** Loads again with the same key. */
  reload: () => void;
  /** Replaces the local value without a request (optimistic updates). */
  setData: (update: (current: T | undefined) => T | undefined) => void;
}

/**
 * Loads data for a key.
 * @param key - Identity of the data (for example a look id); a new key triggers a new load.
 * @param load - Fetches the data; the latest function is always used.
 * @returns The resource state.
 * @example
 * const looks = useResource("looks", () => api.listLooks());
 */
export function useResource<T>(key: string, load: () => Promise<T>): Resource<T> {
  const [version, setVersion] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const runLoad = useEffectEvent(load);

  useEffect(() => {
    let active = true;
    runLoad().then(
      (data) => {
        if (active) setSettled({ key, version, data });
      },
      (error: unknown) => {
        if (active) {
          setSettled((previous) => ({ key, version, data: previous?.key === key ? previous.data : undefined, error }));
        }
      },
    );
    return () => {
      active = false;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const setData = useCallback(
    (update: (current: T | undefined) => T | undefined) =>
      setSettled((previous) => (previous ? { ...previous, data: update(previous.data) } : previous)),
    [],
  );

  const sameKey = settled?.key === key;
  const current = sameKey && settled.version === version;
  return {
    data: sameKey ? settled.data : undefined,
    latest: settled?.data,
    error: current ? settled.error : undefined,
    loading: !current,
    reload,
    setData,
  };
}

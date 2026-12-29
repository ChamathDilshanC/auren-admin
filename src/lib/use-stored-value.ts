/**
 * @file use-stored-value.ts
 * @description React access to a localStorage string through `useSyncExternalStore`: the server
 * render sees `undefined`, the browser sees the stored value, and a write in this tab or another
 * one re-renders every reader. Storage that is blocked or full is treated as empty.
 * @author ChamathDilshanC
 * @created 2026-12-29
 * @lastModified 2026-12-29
 * @module admin
 */

import { useSyncExternalStore } from "react";

/** Dispatched on `window` after a same-tab write (`storage` only fires in other tabs). */
const SYNC_EVENT = "auren-admin:storage";

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SYNC_EVENT, callback);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Blocked storage (private mode, policy): behave as if nothing was stored.
    return null;
  }
}

/**
 * Reads a stored string and follows its changes.
 * @param key - localStorage key.
 * @returns `undefined` before hydration, then the stored string or null.
 */
export function useStoredValue(key: string): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => undefined,
  );
}

/**
 * Stores or removes a string and notifies every {@link useStoredValue} reader in this tab.
 * @param key - localStorage key.
 * @param value - Value to store; null removes it.
 */
export function writeStoredValue(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Blocked or full storage: the choice is simply not remembered.
  }
  window.dispatchEvent(new Event(SYNC_EVENT));
}

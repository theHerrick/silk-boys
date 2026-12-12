"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface SavedPrice {
  /** price per unit in copper */
  copper: number;
  /** when it was saved, ms since epoch */
  savedAt: number;
  /** while true the calculator uses this price instead of the live one */
  active: boolean;
}

export type SavedPrices = Record<number, SavedPrice>;

const KEY = "silk-boys:saved-prices:v1";
const EMPTY: SavedPrices = {};
const listeners = new Set<() => void>();
let cache: SavedPrices | null = null;

function read(): SavedPrices {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as SavedPrices) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: SavedPrices) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode or storage full: keep the in-memory value
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Prices the user saved on this device, by item id. An active saved price
 * stays in use across visits, so a price paid for materials isn't replaced
 * by the live auction price.
 */
export function useSavedPrices() {
  const saved = useSyncExternalStore(subscribe, read, () => EMPTY);

  const save = useCallback((id: number, copper: number) => {
    write({ ...read(), [id]: { copper, savedAt: Date.now(), active: true } });
  }, []);

  const setActive = useCallback((id: number, active: boolean) => {
    const current = read()[id];
    if (current) write({ ...read(), [id]: { ...current, active } });
  }, []);

  const forget = useCallback((id: number) => {
    const next = { ...read() };
    delete next[id];
    write(next);
  }, []);

  return { saved, save, setActive, forget };
}

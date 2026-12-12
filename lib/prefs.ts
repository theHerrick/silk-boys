"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Duration } from "./calc";

export type Metric = "minp" | "mkt" | "med";

export interface Prefs {
  region: "eu" | "us";
  ruleset: string;
  faction: "alliance" | "horde" | "neutral";
  metric: Metric;
  mainItem: { id: number; name: string };
  /** spell id of the chosen recipe */
  recipeSpell: number | null;
  quantity: number;
  duration: Duration;
  relists: number;
}

export const DEFAULT_PREFS: Prefs = {
  region: "eu",
  ruleset: "pvp",
  faction: "horde",
  metric: "minp",
  mainItem: { id: 4306, name: "Silk Cloth" },
  recipeSpell: null,
  quantity: 200,
  duration: 24,
  relists: 0,
};

const KEY = "silk-boys:prefs:v1";
const listeners = new Set<() => void>();
let cache: Prefs | null = null;

function read(): Prefs {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) } : DEFAULT_PREFS;
  } catch {
    cache = DEFAULT_PREFS;
  }
  return cache;
}

function write(next: Prefs) {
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

/** Preferences remembered on this device. The server renders the defaults. */
export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULT_PREFS);
  const update = useCallback((patch: Partial<Prefs>) => write({ ...read(), ...patch }), []);
  return [prefs, update] as const;
}

"use client";

import { useSyncExternalStore } from "react";

const KEY = "silk-boys:addon-banner-dismissed:v1";
const ADDON_URL = "https://github.com/theHerrick/silk-boys-addon";
const listeners = new Set<() => void>();
let hiddenThisSession = false;

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function dismiss() {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // private mode: hide for this session only
  }
  hiddenThisSession = true;
  listeners.forEach((l) => l());
}

/** Links to the in-game addon until the user closes it; remembered per device. */
export function AddonBanner() {
  // Server render reports "dismissed" so returning users never see a flash.
  const dismissed = useSyncExternalStore(subscribe, () => hiddenThisSession || read(), () => true);
  if (dismissed) return null;

  return (
    <aside className="banner banner-addon" aria-label="Silk Boys WoW Forever addon">
      <p>
        Get the{" "}
        <a href={ADDON_URL} target="_blank" rel="noopener noreferrer">
          Silk Boys WoW Forever addon
        </a>{" "}
        on GitHub.
      </p>
      <button type="button" className="banner-close" onClick={dismiss} aria-label="Dismiss addon banner">
        ×
      </button>
    </aside>
  );
}

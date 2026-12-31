"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Connections } from "@/lib/connections";

/** Kept between pages, so coming back to Today shows the last answer at once. */
let latest: Connections | null = null;
let askedAt = 0;
const listeners = new Set<() => void>();

async function ask() {
  // Coming back to the window fires more than one event.
  if (document.visibilityState !== "visible" || Date.now() - askedAt < 2_000) return;
  askedAt = Date.now();
  try {
    const res = await fetch("/api/connections");
    if (!res.ok) return;
    latest = (await res.json()) as Connections;
    listeners.forEach((l) => l());
  } catch {
    // Offline: the last answer stays.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Asked for after the page is up, so Today never waits for another app. Asked again on coming back. */
export function useConnections(on: boolean): Connections | null {
  useEffect(() => {
    if (!on) return;
    void ask();
    document.addEventListener("visibilitychange", ask);
    window.addEventListener("focus", ask);
    window.addEventListener("pageshow", ask);
    return () => {
      document.removeEventListener("visibilitychange", ask);
      window.removeEventListener("focus", ask);
      window.removeEventListener("pageshow", ask);
    };
  }, [on]);
  return useSyncExternalStore(
    subscribe,
    () => latest,
    () => null,
  );
}

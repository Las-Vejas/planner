"use client";

import { useSyncExternalStore } from "react";

/** A running timer has `endsAt`; a paused one has `left` seconds. Kept in the browser so a reload doesn't lose it. */
export type FocusTimer = { date: string; blockId: number } & (
  | { endsAt: number; left?: undefined }
  | { left: number; endsAt?: undefined }
);

const KEY = "planner-focus-timer";
const listeners = new Set<() => void>();
let memory: string | null = null;

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

export function saveTimer(timer: FocusTimer | null) {
  memory = timer && JSON.stringify(timer);
  try {
    if (memory) localStorage.setItem(KEY, memory);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked: the timer still works until the page reloads.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function parse(raw: string | null, date: string): FocusTimer | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as FocusTimer;
    return t.date === date ? t : null;
  } catch {
    return null;
  }
}

export function useFocusTimer(date: string): FocusTimer | null {
  return parse(
    useSyncExternalStore(subscribe, read, () => null),
    date,
  );
}

export function secondsLeft(timer: FocusTimer, nowMs: number): number {
  return Math.max(0, timer.endsAt === undefined ? timer.left : Math.round((timer.endsAt - nowMs) / 1000));
}

export const formatClock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

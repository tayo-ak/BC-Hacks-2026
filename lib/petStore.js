// lib/petStore.js — the ONE live copy of the pet in this browser tab.
//
// Used by usePet() through React's useSyncExternalStore, so:
//   - the server render (and the very first client render) sees "not loaded yet",
//     then the saved pet is read from localStorage — no hydration mismatch;
//   - every second the clock ticks (friendship drifts, cooldowns and moods update);
//   - changes are saved, and changes saved by ANOTHER tab (e.g. /parent) are picked up.
// URL options: ?speed=real (everyday timing instead of demo timing), ?reset=1 (fresh pet).

import { DEFAULT_SPEED } from './contract';
import { createPet, resetPet, tick, timingFor } from './petEngine';
import { STORAGE_KEY, loadState, saveState } from './storage';

const TICK_MS = 1000;

let snapshot = null; // { data, now } once started; null before (and on the server)
let timing = timingFor(DEFAULT_SPEED);
let listeners = new Set();
let started = false;
let interval = null;

const emit = () => listeners.forEach((l) => l());

function readUrlOptions() {
  try {
    const url = new URL(window.location.href);
    const speed = url.searchParams.get('speed');
    const reset = url.searchParams.get('reset') === '1';
    if (reset) {
      url.searchParams.delete('reset'); // don't reset again on refresh
      window.history.replaceState(window.history.state, '', url);
    }
    return { speed, reset };
  } catch {
    return { speed: null, reset: false };
  }
}

function onStorage(event) {
  if (event.key !== STORAGE_KEY) return;
  const now = Date.now();
  const loaded = loadState(now);
  if (!loaded) return;
  // Not saved again: avoids ping-pong between tabs. A game round in progress belongs to
  // THIS tab (its timers run here), so keep this tab's roundOpen: another tab saving
  // mid-round (e.g. /parent) must not cancel the reward for a round already paid for.
  const data = tick(loaded, now, timing);
  snapshot = { data: { ...data, roundOpen: snapshot?.data?.roundOpen ?? false }, now };
  emit();
}

function onTick() {
  const now = Date.now();
  const data = tick(snapshot.data, now, timing);
  if (data !== snapshot.data) saveState(data);
  snapshot = { data, now };
  emit();
}

function start() {
  if (started) return;
  started = true;
  const { speed, reset } = readUrlOptions();
  timing = timingFor(speed ?? DEFAULT_SPEED);
  const now = Date.now();
  let data = loadState(now) ?? createPet(now);
  if (reset) data = resetPet(data, now, timing);
  data = tick(data, now, timing);
  saveState(data);
  snapshot = { data, now };
  window.addEventListener('storage', onStorage);
  interval = setInterval(onTick, TICK_MS);
}

function stop() {
  clearInterval(interval);
  interval = null;
  window.removeEventListener('storage', onStorage);
  started = false;
  snapshot = null;
}

// --- useSyncExternalStore API ------------------------------------------------

export function subscribe(listener) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

export const getSnapshot = () => snapshot;
export const getServerSnapshot = () => null;

// --- for the hook's actions ---------------------------------------------------

export const getTiming = () => timing;

/**
 * Change the pet: `fn(data, now, timing)` returns the new data (or the same object).
 * Returns true if something changed (e.g. Glow was actually spent), false otherwise.
 */
export function update(fn) {
  if (!snapshot) return false;
  const now = Date.now();
  const data = fn(snapshot.data, now, timing);
  if (data === snapshot.data) return false;
  saveState(data);
  snapshot = { data, now };
  emit();
  return true;
}

/** Tests only: forget everything (stops the clock and the storage listener). */
export function resetStoreForTests() {
  stop();
  listeners = new Set();
  timing = timingFor(DEFAULT_SPEED);
}

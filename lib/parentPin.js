'use client';

// lib/parentPin.js — the demo-level 4-digit PIN for /parent (see "Parent page" in
// lib/contract.js).
//
// Saved as a hash in localStorage, never the digits themselves. This keeps a child
// out of the parent page; it is NOT real security (anyone with devtools can clear it).
// Never throws: blocked storage just means "no PIN saved".

import { useSyncExternalStore } from 'react';

export const PIN_KEY = 'aiPet:parentPin:v1';
export const PIN_LENGTH = 4;
const SALT = 'lumo-parent-pin:';

export const isValidPin = (pin) => typeof pin === 'string' && /^\d{4}$/.test(pin);

const getStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

// SHA-256 where the browser allows it. crypto.subtle only exists on https or
// localhost, so on plain http (e.g. a phone on the local Wi-Fi) use a simple
// FNV-1a hash instead. Demo-level either way.
async function hashPin(pin) {
  const text = SALT + pin;
  const subtle = globalThis.crypto?.subtle;
  if (subtle) return `sha256:${toHex(await subtle.digest('SHA-256', new TextEncoder().encode(text)))}`;
  let h = 0x811c9dc5;
  for (const ch of text) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `fnv:${h.toString(16)}`;
}

// --- "is a PIN saved?" for React (updates in this tab and from other tabs) ---------

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function hasPin(storage = getStorage()) {
  try {
    return Boolean(storage?.getItem(PIN_KEY));
  } catch {
    return false;
  }
}

function subscribe(listener) {
  listeners.add(listener);
  const onStorage = (event) => {
    if (event.key === PIN_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** true / false once in the browser; null on the server and the first render. */
export function useHasPin() {
  return useSyncExternalStore(subscribe, () => hasPin(), () => null);
}

// --- actions ---------------------------------------------------------------------

/** Save a new PIN. Returns true if it was saved. */
export async function setPin(pin, storage = getStorage()) {
  if (!isValidPin(pin)) return false;
  try {
    storage.setItem(PIN_KEY, await hashPin(pin));
    emit();
    return true;
  } catch {
    return false;
  }
}

/** true only if a PIN is saved and this one matches it. */
export async function checkPin(pin, storage = getStorage()) {
  if (!isValidPin(pin)) return false;
  try {
    const saved = storage?.getItem(PIN_KEY);
    return Boolean(saved) && saved === (await hashPin(pin));
  } catch {
    return false;
  }
}

/** "Forgot PIN": remove it (the page then asks for a new one). */
export function forgetPin(storage = getStorage()) {
  try {
    storage?.removeItem(PIN_KEY);
  } catch {
    // ignore
  }
  emit();
}

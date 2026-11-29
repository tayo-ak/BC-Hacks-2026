'use client';

// lib/dayLog.js — the parent's daily summary (see "Day log" in lib/contract.js).
//
// After each chat reply, usePet records the reply's LABELS here: a topic word, a
// concern category and Lumo's mood. Never anything the child typed or said.
// Tapping the Call button adds a 'called' alert (the time only).
// Saved under its own key (separate from the pet), emptied at local midnight or
// by "Clear today". The /parent tab updates live through the `storage` event.
//
// Pure helpers (emptyLog, record, sanitizeLog, topMood) + a tiny store for React
// (useDayLog), the same pattern as lib/petStore.js.

import { useSyncExternalStore } from 'react';
import { ANSWER_MOODS, isAlertCategory, isConcern, toTopic } from './contract';
import { dayKey } from './petEngine';

export const DAY_LOG_KEY = 'aiPet:dayLog:v1';
export const MAX_TOPICS = 10;
export const MAX_ALERTS = 20;
const RECHECK_MS = 60_000; // notice midnight while the parent page stays open

// --- pure helpers --------------------------------------------------------------

export const emptyLog = (day) => ({ day, topics: [], moods: {}, alerts: [] });

/** Add one alert (newest first). Starts a fresh log if it's a new day. */
export function addAlert(log, category, now) {
  const day = dayKey(now);
  const base = log && log.day === day ? log : emptyLog(day);
  if (!isAlertCategory(category)) return base;
  return { ...base, alerts: [{ category, at: now }, ...base.alerts].slice(0, MAX_ALERTS) };
}

/** Add one chat reply's labels. Starts a fresh log if it's a new day. */
export function record(log, { topic, concern, emotion } = {}, now) {
  const day = dayKey(now);
  const base = log && log.day === day ? log : emptyLog(day);

  const t = toTopic(topic);
  const topics = t && !base.topics.includes(t) ? [...base.topics, t].slice(-MAX_TOPICS) : base.topics;
  const moods = ANSWER_MOODS.includes(emotion) ? { ...base.moods, [emotion]: (base.moods[emotion] ?? 0) + 1 } : base.moods;
  const alerts = isConcern(concern) ? [{ category: concern, at: now }, ...base.alerts].slice(0, MAX_ALERTS) : base.alerts;

  return { day, topics, moods, alerts };
}

/** Whatever was saved → a valid log for today (anything odd or from another day is dropped). */
export function sanitizeLog(raw, now) {
  const day = dayKey(now);
  if (!raw || typeof raw !== 'object' || raw.day !== day) return emptyLog(day);

  const topics = (Array.isArray(raw.topics) ? raw.topics : [])
    .filter((t) => toTopic(t) === t)
    .filter((t, i, list) => list.indexOf(t) === i)
    .slice(-MAX_TOPICS);

  const moods = {};
  const savedMoods = raw.moods && typeof raw.moods === 'object' ? raw.moods : {};
  for (const m of ANSWER_MOODS) {
    const n = savedMoods[m];
    if (Number.isInteger(n) && n > 0) moods[m] = n;
  }

  const alerts = (Array.isArray(raw.alerts) ? raw.alerts : [])
    .filter((a) => a && isAlertCategory(a.category) && Number.isFinite(a.at))
    .map((a) => ({ category: a.category, at: a.at })) // only these two fields, ever
    .slice(0, MAX_ALERTS);

  return { day, topics, moods, alerts };
}

/** The mood Lumo had most often in chats today, or null. Ties: the order of ANSWER_MOODS. */
export function topMood(log) {
  let best = null;
  for (const m of ANSWER_MOODS) {
    if ((log?.moods?.[m] ?? 0) > (best ? log.moods[best] : 0)) best = m;
  }
  return best;
}

// --- storage (never throws) ----------------------------------------------------

const getStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function loadLog(now, storage = getStorage()) {
  try {
    const raw = storage?.getItem(DAY_LOG_KEY);
    return sanitizeLog(raw ? JSON.parse(raw) : null, now);
  } catch {
    return emptyLog(dayKey(now));
  }
}

function saveLog(log, storage = getStorage()) {
  try {
    storage?.setItem(DAY_LOG_KEY, JSON.stringify(log));
  } catch {
    // ignore: storage full or blocked
  }
}

// --- the live copy for React -------------------------------------------------------

let snapshot = null; // the log once started; null before (and on the server)
let listeners = new Set();
let started = false;
let interval = null;

const emit = () => listeners.forEach((l) => l());

function refresh() {
  const next = loadLog(Date.now());
  if (JSON.stringify(next) === JSON.stringify(snapshot)) return;
  snapshot = next;
  emit();
}

function onStorage(event) {
  if (event.key === DAY_LOG_KEY || event.key === null) refresh(); // null = storage cleared
}

function start() {
  if (started) return;
  started = true;
  snapshot = loadLog(Date.now());
  window.addEventListener('storage', onStorage);
  interval = setInterval(refresh, RECHECK_MS);
}

function stop() {
  clearInterval(interval);
  interval = null;
  window.removeEventListener('storage', onStorage);
  started = false;
  snapshot = null;
}

function subscribe(listener) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

/** Today's log for the parent page, or null while loading (and on the server). */
export function useDayLog() {
  return useSyncExternalStore(subscribe, () => snapshot, () => null);
}

/** Called by usePet after each chat reply. Labels only. */
export function recordChat(labels, now = Date.now()) {
  const next = record(loadLog(now), labels, now);
  saveLog(next);
  if (started) {
    snapshot = next;
    emit();
  }
}

/** The child tapped Call: the parent sees "Called you" + the time. Never blocks the call. */
export function recordCall(now = Date.now()) {
  const next = addAlert(loadLog(now), 'called', now);
  saveLog(next);
  if (started) {
    snapshot = next;
    emit();
  }
}

/** "Clear today" (and "Forgot PIN"). */
export function clearToday(now = Date.now()) {
  const next = emptyLog(dayKey(now));
  saveLog(next);
  if (started) {
    snapshot = next;
    emit();
  }
}

/** Tests only. */
export function resetDayLogForTests() {
  stop();
  listeners = new Set();
}

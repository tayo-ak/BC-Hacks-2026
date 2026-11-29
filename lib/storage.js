// lib/storage.js — save / load the pet in the browser (localStorage).
//
// Never throws: private mode, full storage or corrupt data just mean "start fresh".
// Loading is defensive: every field is checked, and anything missing or the wrong
// type falls back to a brand-new pet's value, so old or hand-edited data can't crash the app.

import { MOODS, PARENT_TASK_REWARD, ROLES, clampStat } from './contract';
import { getActivityById } from './activities';
import { MAX_MESSAGES, createPet } from './petEngine';

export const STORAGE_KEY = 'aiPet:v1';

const getStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // e.g. storage blocked by the browser
  }
};

const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Turn whatever was saved into a valid state (or null if it's not ours at all). */
export function sanitize(data, now) {
  if (!data || typeof data !== 'object' || data.version !== 1) return null;
  const base = createPet(now);

  const messages = (Array.isArray(data.messages) ? data.messages : [])
    .filter((m) => m && ROLES.includes(m.role) && typeof m.text === 'string' && m.text.trim())
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, text: str(m.text, 1000) }));

  // Every parent task is worth the same (contract), whatever was saved.
  const task = (t) =>
    t && typeof t.id === 'string' && typeof t.title === 'string'
      ? { id: t.id, emoji: str(t.emoji, 16) || '⭐', title: str(t.title, 40), steps: [], reward: PARENT_TASK_REWARD, stat: 'glow', source: 'parent' }
      : null;
  const unique = (list) => list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i);
  // A time in the future would stop drift / hunger: cap at now.
  const past = (v) => Math.min(num(v, now), now);
  const contact = (c) =>
    c && typeof c.id === 'string' && typeof c.name === 'string' && typeof c.phone === 'string'
      ? { id: c.id, name: str(c.name, 20), emoji: str(c.emoji, 16) || '🧑', phone: str(c.phone, 20) }
      : null;
  const done = (d) =>
    d && typeof d.id === 'string' && typeof d.title === 'string'
      ? { id: d.id, emoji: str(d.emoji, 16), title: str(d.title, 40), at: num(d.at, now) }
      : null;
  const cd = data.cooldownUntil && typeof data.cooldownUntil === 'object' ? data.cooldownUntil : {};

  const parentTasks = Array.isArray(data.parentTasks)
    ? unique(data.parentTasks.map(task).filter(Boolean)).slice(0, 10)
    : base.parentTasks;
  const doneToday = Array.isArray(data.doneToday) ? data.doneToday.map(done).filter(Boolean).slice(0, 50) : [];
  // Waiting for the parent: only tasks that still exist and aren't already done, once each.
  const pendingToday = unique(
    (Array.isArray(data.pendingToday) ? data.pendingToday : [])
      .filter((p) => p && typeof p.id === 'string' && parentTasks.some((t) => t.id === p.id))
      .filter((p) => !doneToday.some((d) => d.id === p.id))
      .map((p) => ({ id: p.id, at: num(p.at, now) })),
  );
  const rejected = data.lastRejected;

  return {
    ...base,
    glow: clampStat(num(data.glow, base.glow)),
    friendship: clampStat(num(data.friendship, base.friendship)),
    lastDriftAt: past(data.lastDriftAt),
    lastFedAt: past(data.lastFedAt),
    lastNapAt: past(data.lastNapAt),
    napUntil: num(data.napUntil, 0),
    excitedUntil: num(data.excitedUntil, 0),
    chatMood: MOODS.includes(data.chatMood) ? data.chatMood : null,
    chatMoodUntil: num(data.chatMoodUntil, 0),
    cooldownUntil: { feed: num(cd.feed, 0), play: num(cd.play, 0), sleep: num(cd.sleep, 0) },
    messages: messages.length ? messages : base.messages,
    // Looked up again by id (never trust a saved object). Gone if the parent deleted that task.
    suggestedActivity: getActivityById(data.suggestedActivity?.id, parentTasks),
    parentTasks,
    contacts: Array.isArray(data.contacts) ? data.contacts.map(contact).filter(Boolean).slice(0, 1) : base.contacts,
    day: typeof data.day === 'string' ? data.day : base.day,
    doneToday,
    pendingToday,
    lastRejected:
      rejected && typeof rejected === 'object' && typeof rejected.id === 'string' && typeof rejected.title === 'string'
        ? { id: rejected.id, title: str(rejected.title, 40), at: num(rejected.at, 0) }
        : null,
    gameRoundsUsed: Math.max(0, Math.floor(num(data.gameRoundsUsed, 0))),
    chatsUsed: Math.max(0, Math.floor(num(data.chatsUsed, 0))),
    roundOpen: false, // a paid round never survives a refresh (its timers are gone)
    lastReward:
      data.lastReward && typeof data.lastReward === 'object' && ['glow', 'friendship'].includes(data.lastReward.bar)
        ? { amount: num(data.lastReward.amount, 0), bar: data.lastReward.bar, at: num(data.lastReward.at, 0) }
        : null,
    lastCare:
      data.lastCare && typeof data.lastCare === 'object' && ['feed', 'play', 'sleep'].includes(data.lastCare.action)
        ? { action: data.lastCare.action, amount: num(data.lastCare.amount, 0), at: num(data.lastCare.at, 0) }
        : null,
  };
}

/** The saved pet, or null (nothing saved yet, unreadable, or not ours). */
export function loadState(now, storage = getStorage()) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw), now) : null;
  } catch {
    return null;
  }
}

/** Save the pet. Fails silently (the pet just won't be remembered). */
export function saveState(state, storage = getStorage()) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore: storage full or blocked
  }
}

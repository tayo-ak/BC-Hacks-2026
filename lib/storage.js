// lib/storage.js — save / load the pet in the browser (localStorage).
//
// Never throws: private mode, full storage or corrupt data just mean "start fresh".
// Loading is defensive: every field is checked, and anything missing or the wrong
// type falls back to a brand-new pet's value, so old or hand-edited data can't crash the app.

import { MOODS, ROLES, clampStat } from './contract';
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

  const task = (t) =>
    t && typeof t.id === 'string' && typeof t.title === 'string'
      ? { id: t.id, emoji: str(t.emoji, 8) || '⭐', title: str(t.title, 40), steps: [], reward: num(t.reward, 10), stat: 'glow', source: 'parent' }
      : null;
  const contact = (c) =>
    c && typeof c.id === 'string' && typeof c.name === 'string' && typeof c.phone === 'string'
      ? { id: c.id, name: str(c.name, 20), emoji: str(c.emoji, 8) || '🧑', phone: str(c.phone, 20) }
      : null;
  const done = (d) =>
    d && typeof d.id === 'string' && typeof d.title === 'string'
      ? { id: d.id, emoji: str(d.emoji, 8), title: str(d.title, 40), at: num(d.at, now) }
      : null;
  const cd = data.cooldownUntil && typeof data.cooldownUntil === 'object' ? data.cooldownUntil : {};

  return {
    ...base,
    glow: clampStat(num(data.glow, base.glow)),
    friendship: clampStat(num(data.friendship, base.friendship)),
    lastDriftAt: num(data.lastDriftAt, now),
    lastFedAt: num(data.lastFedAt, now),
    lastNapAt: num(data.lastNapAt, now),
    napUntil: num(data.napUntil, 0),
    excitedUntil: num(data.excitedUntil, 0),
    chatMood: MOODS.includes(data.chatMood) ? data.chatMood : null,
    chatMoodUntil: num(data.chatMoodUntil, 0),
    cooldownUntil: { feed: num(cd.feed, 0), play: num(cd.play, 0), sleep: num(cd.sleep, 0) },
    messages: messages.length ? messages : base.messages,
    suggestedActivity: null, // re-suggested when needed; never trust a saved object here
    parentTasks: Array.isArray(data.parentTasks) ? data.parentTasks.map(task).filter(Boolean).slice(0, 10) : base.parentTasks,
    contacts: Array.isArray(data.contacts) ? data.contacts.map(contact).filter(Boolean).slice(0, 1) : base.contacts,
    day: typeof data.day === 'string' ? data.day : base.day,
    doneToday: Array.isArray(data.doneToday) ? data.doneToday.map(done).filter(Boolean).slice(0, 50) : [],
    gameRoundsUsed: Math.max(0, num(data.gameRoundsUsed, 0)),
    lastReward:
      data.lastReward && typeof data.lastReward === 'object' && ['glow', 'friendship'].includes(data.lastReward.bar)
        ? { amount: num(data.lastReward.amount, 0), bar: data.lastReward.bar, at: num(data.lastReward.at, 0) }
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

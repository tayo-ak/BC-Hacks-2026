// lib/petEngine.js — all the pet's rules, as PURE functions.
//
// Every function takes the current state + the current time (`now`, in ms) and
// returns a NEW state (or the same object when nothing changed). No timers, no
// storage, no React: that wiring lives in lib/petStore.js and lib/usePet.js.
// Rules follow lib/contract.js:
//   - Glow is a currency: it grows ONLY from parent tasks, NEVER drifts, and is spent
//     on extra chats / game rounds once the day's free ones are used (lib/contract.js GLOW).
//   - Friendship grows from care buttons and games, and drifts down over time but never
//     below STAT_FLOOR (the pet never dies). Only Friendship affects mood.
//   - Mood priority: talking → excited → (chat reply mood) → napping → hungry → tired → sad → happy.

import {
  CARE_ACTIONS,
  CARE_REWARD,
  CONTACT_NAME_MAX,
  GLOW,
  LOW_STAT,
  PARENT_TASK_EMOJI,
  PARENT_TASK_REWARD,
  PARENT_TASKS_MAX,
  PET_NAME,
  SPEND_REASONS,
  STAT_FLOOR,
  TASK_TITLE_MAX,
  TIMING,
  DEFAULT_SPEED,
  clampStat,
  isMood,
} from './contract';
import { getActivityById, pickActivity } from './activities';

export const MAX_MESSAGES = 30;
export const GREETING = `Hi! I'm ${PET_NAME}! I'm so happy to see you!`;

// What a brand-new device starts with, so the demo works before a parent sets anything up.
// 555-01xx numbers are reserved for fiction: safe, they reach nobody.
const SEED_TASKS = ['Brush your teeth', 'Pack your backpack', 'Read for 10 minutes'];
const SEED_CONTACT = { name: 'Mum', emoji: '👩', phone: '+16045550101' };

// Note: only Friendship drifts down over time (the pet needs looking after). Glow is
// earned (parent tasks) and spent (extra chats / rounds), never lost to time.

/** Local calendar day, e.g. '2026-11-28' (so "today" resets at the child's midnight). */
export function dayKey(now) {
  const d = new Date(now);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const timingFor = (speed) => TIMING[speed] ?? TIMING[DEFAULT_SPEED];

function makeTask(title, now, existing = []) {
  let id = `parent-${now}`;
  for (let i = 1; existing.some((t) => t.id === id); i++) id = `parent-${now}-${i}`;
  return {
    id,
    emoji: PARENT_TASK_EMOJI,
    title,
    steps: [],
    reward: PARENT_TASK_REWARD,
    stat: 'glow',
    source: 'parent',
  };
}

function makeContact({ name, emoji, phone }, now) {
  const cleanName = typeof name === 'string' ? name.trim().slice(0, CONTACT_NAME_MAX) : '';
  const cleanPhone = typeof phone === 'string' ? phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '') : '';
  if (!cleanName || cleanPhone.replace(/\D/g, '').length < 3) return null;
  return { id: `contact-${now}`, name: cleanName, emoji: typeof emoji === 'string' && emoji ? emoji : '🧑', phone: cleanPhone };
}

/** A brand-new pet (first ever start). */
export function createPet(now) {
  const parentTasks = [];
  for (const title of SEED_TASKS) parentTasks.push(makeTask(title, now, parentTasks));
  return {
    version: 1,
    glow: GLOW.start,
    friendship: 50,
    lastDriftAt: now,
    lastFedAt: now,
    lastNapAt: now,
    napUntil: 0,
    excitedUntil: 0,
    chatMood: null,
    chatMoodUntil: 0,
    cooldownUntil: { feed: 0, play: 0, sleep: 0 },
    messages: [{ role: 'pet', text: GREETING }],
    suggestedActivity: null,
    parentTasks,
    contacts: [makeContact(SEED_CONTACT, now)],
    day: dayKey(now),
    doneToday: [],
    pendingToday: [], // parent tasks the child ticked, waiting for the parent: [{ id, at }]
    lastRejected: null, // { id, title, at } when the parent said "Not done"
    gameRoundsUsed: 0, // free rounds used today
    chatsUsed: 0, // free chat messages used today
    roundOpen: false, // a game round has been paid for and not finished yet
    lastReward: null,
    lastCare: null,
  };
}

/**
 * Back to a brand-new pet for rehearsals, KEEPING the parent's tasks and contact
 * (whatever they are now). The pet shows 'excited' for a moment so you can see it worked.
 */
export function resetPet(state, now, timing = timingFor()) {
  const fresh = createPet(now);
  return {
    ...fresh,
    parentTasks: state?.parentTasks ?? fresh.parentTasks,
    contacts: state?.contacts ?? fresh.contacts,
    excitedUntil: now + timing.excitedMs,
  };
}

/** New calendar day: clear today's list and the free chats / game rounds. */
export function rollDay(state, now) {
  const today = dayKey(now);
  if (state.day === today) return state;
  return { ...state, day: today, doneToday: [], pendingToday: [], lastRejected: null, gameRoundsUsed: 0, chatsUsed: 0 };
}

/** Time passes: Friendship drifts down (never below STAT_FLOOR), the day may roll over. Glow never drifts. */
export function tick(state, now, timing = timingFor()) {
  let next = rollDay(state, now);
  const steps = Math.floor((now - next.lastDriftAt) / timing.driftEveryMs);
  if (steps > 0) {
    const drop = (v) => (v <= STAT_FLOOR ? v : Math.max(STAT_FLOOR, v - steps));
    next = {
      ...next,
      friendship: drop(next.friendship),
      lastDriftAt: next.lastDriftAt + steps * timing.driftEveryMs,
    };
  }
  return next;
}

/** Which care buttons are resting right now. */
export function cooldownsAt(state, now) {
  const c = state?.cooldownUntil ?? {};
  return { feed: now < (c.feed ?? 0), play: now < (c.play ?? 0), sleep: now < (c.sleep ?? 0) };
}

/** Feed / Play / Nap ('sleep'). Gives CARE_REWARD friendship (never glow). Ignored while resting. */
export function care(state, action, now, timing = timingFor()) {
  if (!CARE_ACTIONS.includes(action) || cooldownsAt(state, now)[action]) return state;
  const next = {
    ...state,
    friendship: clampStat(state.friendship + CARE_REWARD),
    cooldownUntil: { ...state.cooldownUntil, [action]: now + timing.cooldownMs },
    lastCare: { action, amount: CARE_REWARD, at: now },
  };
  if (action === 'sleep') {
    next.napUntil = now + timing.napMs;
    next.lastNapAt = now;
    next.excitedUntil = 0;
    next.chatMoodUntil = 0; // a recent chat mood must not hide the nap
  } else {
    // Eating or playing wakes the pet up and makes it happy for a moment.
    next.napUntil = 0;
    next.excitedUntil = now + timing.excitedMs;
    if (action === 'feed') next.lastFedAt = now;
  }
  return next;
}

/** The pet's mood right now (see the priority at the top of this file). */
export function moodAt(state, now, { thinking = false } = {}, timing = timingFor()) {
  if (thinking) return 'talking';
  if (now < state.excitedUntil) return 'excited';
  if (state.chatMood && now < state.chatMoodUntil && isMood(state.chatMood)) return state.chatMood;
  if (now < state.napUntil) return 'sleepy';
  if (now - state.lastFedAt > timing.hungryAfterMs) return 'hungry';
  if (now - state.lastNapAt > timing.tiredAfterMs) return 'sleepy';
  if (state.friendship < LOW_STAT) return 'sad'; // never because of Glow (it's a currency)
  return 'happy';
}

// --- Glow: free allowances and spending ----------------------------------------

/** Free game rounds left today. */
export const gameRoundsLeft = (state) => Math.max(0, GLOW.freeGameRoundsPerDay - (state.gameRoundsUsed ?? 0));

/** Free chat messages left today. */
export const freeChatsLeft = (state) => Math.max(0, GLOW.freeChatsPerDay - (state.chatsUsed ?? 0));

/**
 * Spend Glow. Returns the SAME object (nothing spent) if the amount isn't a positive
 * whole number, the reason isn't one of SPEND_REASONS, or there isn't enough Glow.
 */
export function spendGlow(state, amount, reason) {
  if (!Number.isInteger(amount) || amount <= 0 || !SPEND_REASONS.includes(reason)) return state;
  if (state.glow < amount) return state;
  return { ...state, glow: state.glow - amount };
}

/** Can a round start right now (a free one, or enough Glow for an extra one)? */
export const canStartGameRound = (state) => gameRoundsLeft(state) > 0 || state.glow >= GLOW.gameRoundCost;

/**
 * Start / Play again: pay for one round (a free one first, else GLOW.gameRoundCost Glow).
 * Returns the SAME object if it can't be paid.
 */
export function startGameRound(state) {
  if (gameRoundsLeft(state) > 0) return { ...state, gameRoundsUsed: state.gameRoundsUsed + 1, roundOpen: true };
  const paid = spendGlow(state, GLOW.gameRoundCost, 'game');
  return paid === state ? state : { ...paid, roundOpen: true };
}

/**
 * What a chat message will cost: 'safety' (worried: always free, never blocked),
 * 'free' (one of today's free chats), 'glow' (GLOW.chatCost) or 'blocked' (not enough Glow).
 */
export function chatPrice(state, worried = false) {
  if (worried) return 'safety';
  if (freeChatsLeft(state) > 0) return 'free';
  if (state.glow >= GLOW.chatCost) return 'glow';
  return 'blocked';
}

/** Pay for a chat message at the price from chatPrice ('safety' / 'blocked': nothing changes). */
export function payForChat(state, price) {
  if (price === 'free') return { ...state, chatsUsed: (state.chatsUsed ?? 0) + 1 };
  if (price === 'glow') return spendGlow(state, GLOW.chatCost, 'chat');
  return state;
}

/** Undo payForChat (the reply showed it was a safety message: those are always free). */
export function refundChat(state, price) {
  if (price === 'free') return { ...state, chatsUsed: Math.max(0, (state.chatsUsed ?? 0) - 1) };
  if (price === 'glow') return { ...state, glow: clampStat(state.glow + GLOW.chatCost) };
  return state;
}

const isDoneToday = (state, id) => state.doneToday.some((d) => d.id === id);
const isPending = (state, id) => (state.pendingToday ?? []).some((p) => p.id === id);

/** Add an activity's reward: its bar, today's list, the celebration and a happy pet. */
function reward(state, activity, now, timing) {
  const bar = activity.stat === 'glow' ? 'glow' : 'friendship';
  const amount = activity.reward;
  return {
    ...state,
    [bar]: clampStat(state[bar] + amount),
    doneToday: [{ id: activity.id, emoji: activity.emoji, title: activity.title, at: now }, ...state.doneToday],
    lastReward: { amount, bar, at: now },
    excitedUntil: now + timing.excitedMs,
    napUntil: 0,
  };
}

/**
 * The child ticked a task, or a game round ended.
 * Parent task → it WAITS for the parent (pendingToday), no Glow yet (approveTask gives it).
 * Game → FRIENDSHIP straight away (only after a paid startGameRound: one reward per round).
 */
export function completeActivity(state, id, now, timing = timingFor()) {
  const activity = getActivityById(id, state.parentTasks);
  if (!activity) return state;
  const clearSuggestion = (s) => (s.suggestedActivity?.id === id ? { ...s, suggestedActivity: null } : s);

  if (activity.source === 'parent') {
    if (isDoneToday(state, id) || isPending(state, id)) return state; // no double tick
    return clearSuggestion({
      ...state,
      pendingToday: [{ id, at: now }, ...(state.pendingToday ?? [])],
      lastRejected: null, // trying again: the "not done yet" note can go
    });
  }

  if (activity.stat === 'glow') return state; // Glow ONLY from parent tasks
  const isGame = Boolean(activity.game);
  if (isGame && !state.roundOpen) return state; // no round was started (and paid for)
  return clearSuggestion({ ...reward(state, activity, now, timing), roundOpen: isGame ? false : state.roundOpen });
}

/** Parent page: a waiting task really is done → +Glow, into today's list, celebration. */
export function approveTask(state, id, now, timing = timingFor()) {
  const task = state.parentTasks.find((t) => t.id === id);
  if (!task || !isPending(state, id) || isDoneToday(state, id)) return state;
  const activity = getActivityById(id, state.parentTasks);
  if (!activity || activity.source !== 'parent') return state; // Glow ONLY from parent tasks
  return reward({ ...state, pendingToday: state.pendingToday.filter((p) => p.id !== id) }, activity, now, timing);
}

/** Parent page: a waiting task isn't done → back to "not done", with a kind note for the child. */
export function rejectTask(state, id, now) {
  const task = state.parentTasks.find((t) => t.id === id);
  if (!task || !isPending(state, id)) return state;
  return {
    ...state,
    pendingToday: state.pendingToday.filter((p) => p.id !== id),
    lastRejected: { id, title: task.title, at: now },
  };
}

/** "Give me an idea": suggest something and say it in the chat. */
export function requestActivity(state) {
  // A task waiting for the parent counts as done here (don't suggest it again).
  const activity = pickActivity(state.parentTasks, [...state.doneToday, ...(state.pendingToday ?? [])], gameRoundsLeft(state));
  const text = activity
    ? `How about this: ${activity.emoji} ${activity.title}?`
    : "You've done everything for today! 🌟 Great job!";
  return addMessage({ ...state, suggestedActivity: activity }, { role: 'pet', text });
}

export function addMessage(state, message) {
  return { ...state, messages: [...state.messages, message].slice(-MAX_MESSAGES) };
}

/** React to a chat reply: a mood for a little while, and maybe a suggested activity. */
export function applyChatReply(state, { emotion, activityId }, now, timing = timingFor()) {
  const activity = typeof activityId === 'string' ? getActivityById(activityId, state.parentTasks) : null;
  return {
    ...state,
    chatMood: isMood(emotion) && emotion !== 'talking' ? emotion : null,
    chatMoodUntil: now + timing.chatMoodMs,
    suggestedActivity: activity ?? state.suggestedActivity,
  };
}

// --- Parent page --------------------------------------------------------------

export function addParentTask(state, title, now) {
  const clean = typeof title === 'string' ? title.trim().slice(0, TASK_TITLE_MAX) : '';
  if (!clean || state.parentTasks.length >= PARENT_TASKS_MAX) return state;
  return { ...state, parentTasks: [...state.parentTasks, makeTask(clean, now, state.parentTasks)] };
}

export function removeParentTask(state, id) {
  if (!state.parentTasks.some((t) => t.id === id)) return state;
  return {
    ...state,
    parentTasks: state.parentTasks.filter((t) => t.id !== id),
    pendingToday: (state.pendingToday ?? []).filter((p) => p.id !== id),
  };
}

/** Sets THE connected parent (only one; replaces any existing contact). */
export function addContact(state, contact, now) {
  const made = makeContact(contact ?? {}, now);
  return made ? { ...state, contacts: [made] } : state;
}

export function removeContact(state, id) {
  if (!state.contacts.some((c) => c.id === id)) return state;
  return { ...state, contacts: state.contacts.filter((c) => c.id !== id) };
}

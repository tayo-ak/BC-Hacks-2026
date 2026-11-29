'use client';

// lib/usePet.js — the pet, for every screen (shape: see "What usePet() returns" in lib/contract.js).
//
// Thin wiring only:
//   - the rules live in lib/petEngine.js (pure functions),
//   - the live, saved, tab-synced copy lives in lib/petStore.js,
//   - chat talks to POST /api/chat, with a pre-written fallback if that fails.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { PET_NAME } from './contract';
import { fallbackReply, needsGrownUp } from './chatFallback';
import { recordChat } from './dayLog';
import * as engine from './petEngine';
import { getServerSnapshot, getSnapshot, getTiming, subscribe, update } from './petStore';

const CHAT_TIMEOUT_MS = 12000; // give up on the server after this, use a fallback
const SUGGEST_CALL_MS = 30000; // suggestCall "clears on its own" after this
const CARE_POP_MS = 2000; // lastCare is reported this long after a press (for the "+3 ♥" pop)
const REWARD_FRESH_MS = 2500; // lastReward is reported this long after a reward (for the celebration)

const NOT_LOADED = {
  pet: { name: PET_NAME, glow: 0, friendship: 0, mood: 'happy' },
  cooldowns: { feed: false, play: false, sleep: false },
};

// Ask the server for the pet's reply. Never throws: no internet or a slow server
// gets a pre-written reply instead.
async function fetchReply(body, lastText) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (typeof data?.reply !== 'string' || !data.reply.trim()) throw new Error('empty reply');
    return data;
  } catch {
    return fallbackReply(lastText, { contactNames: body.contactNames });
  } finally {
    clearTimeout(timer);
  }
}

export default function usePet() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [isThinking, setIsThinking] = useState(false);
  const [suggestCall, setSuggestCall] = useState(false);
  const thinkingRef = useRef(false);
  const callTimer = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(callTimer.current);
    };
  }, []);

  const sendMessage = useCallback(async (text) => {
    const clean = typeof text === 'string' ? text.trim() : '';
    const current = getSnapshot();
    if (!clean) return { sent: false, reason: 'empty' };
    if (thinkingRef.current || !current) return { sent: false, reason: 'busy' }; // while replying, or before loading

    // 0. The price: worried messages are ALWAYS free (safety first), then today's free
    //    chats, then Glow. Not enough Glow: nothing is sent (the UI says how to earn more).
    const price = engine.chatPrice(current.data, needsGrownUp(clean));
    if (price === 'blocked') return { sent: false, reason: 'no-glow' };

    // 1. Show the child's message (and pay for it) and start "thinking".
    update((data) => engine.payForChat(engine.addMessage(data, { role: 'user', text: clean }), price));
    thinkingRef.current = true;
    setIsThinking(true);

    try {
      // 2. Ask the server. Only the connected parent's NAME is sent (never a phone number).
      const data = getSnapshot().data;
      const { now } = getSnapshot();
      const reply = await fetchReply(
        {
          messages: data.messages,
          pet: { name: PET_NAME, glow: data.glow, friendship: data.friendship, mood: engine.moodAt(data, now, {}, getTiming()) },
          parentTasks: data.parentTasks,
          contactNames: data.contacts[0] ? [data.contacts[0].name] : [],
        },
        clean,
      );

      // 3. Show the reply and react to it. (If the whole page closed while waiting, the
      //    store has stopped and the reply is simply dropped.)
      update((d, t, timing) =>
        engine.applyChatReply(engine.addMessage(d, { role: 'pet', text: reply.reply }), reply, t, timing),
      );
      // The parent's daily summary: labels only (topic, concern, mood), never the words.
      recordChat({ topic: reply.topic, concern: reply.concern, emotion: reply.emotion });
      if (reply.suggestCall === true) {
        // A safety message (spotted by the server / AI): give back what it cost.
        update((d) => engine.refundChat(d, price));
        if (mountedRef.current) {
          setSuggestCall(true);
          clearTimeout(callTimer.current);
          callTimer.current = setTimeout(() => setSuggestCall(false), SUGGEST_CALL_MS);
        }
      }
    } finally {
      // Always end "thinking", even if something above goes wrong, so chat never gets stuck.
      thinkingRef.current = false;
      if (mountedRef.current) setIsThinking(false);
    }
    return { sent: true };
  }, []);

  // Glow spending: true if it was spent, false if not enough (or an invalid amount / reason).
  const spendGlow = useCallback((amount, reason) => update((d) => engine.spendGlow(d, amount, reason)), []);

  const actions = useMemo(
    () => ({
      // Kid screens
      feed: () => update((d, now, timing) => engine.care(d, 'feed', now, timing)),
      play: () => update((d, now, timing) => engine.care(d, 'play', now, timing)),
      sleep: () => update((d, now, timing) => engine.care(d, 'sleep', now, timing)),
      sendMessage,
      requestActivity: () => update((d) => engine.requestActivity(d)),
      startGameRound: () => update((d) => engine.startGameRound(d)), // true if paid (free or Glow)
      completeActivity: (id) => update((d, now, timing) => engine.completeActivity(d, id, now, timing)),

      // Parent page
      addParentTask: (title) => update((d, now) => engine.addParentTask(d, title, now)),
      removeParentTask: (id) => update((d) => engine.removeParentTask(d, id)),
      approveTask: (id) => update((d, now, timing) => engine.approveTask(d, id, now, timing)),
      rejectTask: (id) => update((d, now) => engine.rejectTask(d, id, now)),
      addContact: (contact) => update((d, now) => engine.addContact(d, contact, now)),
      removeContact: (id) => update((d) => engine.removeContact(d, id)),

      // Hidden (rehearsals): fresh pet, keeps parent tasks + contact
      reset: () => update((d, now, timing) => engine.resetPet(d, now, timing)),
    }),
    [sendMessage],
  );

  if (!snap) {
    return {
      isLoaded: false,
      ...NOT_LOADED,
      messages: [],
      isThinking,
      suggestedActivity: null,
      parentTasks: [],
      glow: 0,
      freeChatsLeftToday: 0,
      gameRoundsLeftToday: 0,
      spendGlow,
      doneToday: [],
      pendingToday: [],
      lastRejected: null,
      lastReward: null,
      lastCare: null,
      contacts: [],
      suggestCall,
      actions,
    };
  }

  const { data, now } = snap;
  return {
    isLoaded: true,
    pet: {
      name: PET_NAME,
      glow: data.glow,
      friendship: data.friendship,
      mood: engine.moodAt(data, now, { thinking: isThinking }, getTiming()),
    },
    messages: data.messages,
    isThinking,
    cooldowns: engine.cooldownsAt(data, now),
    suggestedActivity: data.suggestedActivity,
    parentTasks: data.parentTasks,
    glow: data.glow,
    freeChatsLeftToday: engine.freeChatsLeft(data),
    gameRoundsLeftToday: engine.gameRoundsLeft(data), // FREE rounds left
    spendGlow,
    doneToday: data.doneToday,
    pendingToday: data.pendingToday ?? [],
    // Kept until the child ticks a task again (or a new day), so a child who was on
    // another tab still sees the kind "not done yet" note when they open Tasks.
    lastRejected: data.lastRejected ?? null,
    // Only while fresh, so the celebration doesn't replay after a refresh.
    lastReward: data.lastReward && now - data.lastReward.at < REWARD_FRESH_MS ? data.lastReward : null,
    // Only while fresh, so the "+3 ♥" pop doesn't replay after a refresh.
    lastCare: data.lastCare && now - data.lastCare.at < CARE_POP_MS ? data.lastCare : null,
    contacts: data.contacts,
    suggestCall,
    actions,
  };
}

export { usePet };

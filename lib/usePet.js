'use client';

// lib/usePet.js — STUB VERSION, with REAL CHAT
//
// Returns pretend data in the exact shape agreed in lib/contract.js, so Dev A
// can build every screen now. Chat is real: actions.sendMessage(text) talks to
// POST /api/chat (with a pre-written fallback if that fails). The other actions
// don't change anything yet; they just log to the browser console.
//
// Dev B will replace the rest later (task 10). The shape will NOT change,
// so screens built against this stub keep working.
//
// To test other looks, edit the sample data below (e.g. set mood: 'sad',
// glow: 15, isThinking: true, suggestedActivity: null, gameRoundsLeftToday: 0).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PET_NAME, GAME_ROUNDS_PER_DAY, isMood } from './contract';
import { GAME_ACTIVITIES, getActivityById } from './activities';
import { fallbackReply } from './chatFallback';

const MAX_MESSAGES = 30; // contract: at most 30 kept
const CHAT_TIMEOUT_MS = 12000; // give up on the server after this, use a fallback
const SUGGEST_CALL_MS = 30000; // suggestCall "clears on its own" after this

const SAMPLE_PET = {
  name: PET_NAME,
  glow: 72,          // from parent tasks (real life)
  friendship: 40,    // from caring + mini-games (in the app)
  mood: 'happy',
};

const SAMPLE_MESSAGES = [
  { role: 'pet', text: `Hi! I'm ${PET_NAME}! I'm so happy to see you!` },
  { role: 'user', text: 'How are you?' },
  { role: 'pet', text: 'I feel great! Did you finish your homework?' },
  { role: 'user', text: "I'm bored" },
  { role: 'pet', text: 'Want to float through the clouds with me? ☁️' },
];

// A game, so Dev A can build the "Play" button.
const SAMPLE_SUGGESTED = GAME_ACTIVITIES[0];

// Parent tasks are just a title. The rest is filled in, and they all give glow.
const SAMPLE_PARENT_TASKS = [
  { id: 'parent-1', emoji: '⭐', title: 'Do your homework', steps: [], reward: 10, stat: 'glow', source: 'parent' },
  { id: 'parent-2', emoji: '⭐', title: 'Tidy your room', steps: [], reward: 10, stat: 'glow', source: 'parent' },
  { id: 'parent-3', emoji: '⭐', title: 'Brush your teeth', steps: [], reward: 10, stat: 'glow', source: 'parent' },
];

const SAMPLE_CONTACTS = [
  // 555 numbers are fake, safe for testing.
  { id: 'contact-1', name: 'Mum', emoji: '👩', phone: '+16045550101' },
  { id: 'contact-2', name: 'Dad', emoji: '👨', phone: '+16045550102' },
];

const SAMPLE_DONE_TODAY = [
  { id: 'parent-2', emoji: '⭐', title: 'Tidy your room', at: Date.now() - 60 * 60 * 1000 },
];

const SAMPLE_REWARD = { amount: 10, bar: 'glow', at: Date.now() };

const log = (name) => (...args) => console.log(`[usePet stub] ${name}`, ...args);

const STUB_ACTIONS = {
  // Kid screens
  feed: log('feed'),
  play: log('play'),
  sleep: log('sleep'),
  requestActivity: log('requestActivity'),
  completeActivity: log('completeActivity'),

  // Parent page
  addParentTask: log('addParentTask'),
  removeParentTask: log('removeParentTask'),
  addContact: log('addContact'),
  removeContact: log('removeContact'),

  // Hidden
  reset: log('reset'),
};

// Ask the server for Lumo's reply. Never throws: no internet or a slow server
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
  const [messages, setMessages] = useState(SAMPLE_MESSAGES);
  const [mood, setMood] = useState(SAMPLE_PET.mood);
  const [isThinking, setIsThinking] = useState(false);
  const [suggestedActivity, setSuggestedActivity] = useState(SAMPLE_SUGGESTED);
  const [suggestCall, setSuggestCall] = useState(false);

  // Always-current copies for use inside sendMessage (avoids stale values).
  const messagesRef = useRef(SAMPLE_MESSAGES);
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

  const pet = useMemo(() => ({ ...SAMPLE_PET, mood }), [mood]);

  // The device is connected to one parent (contacts[0]), so only that name goes
  // to the AI: the pet never offers to call someone the Call button can't reach.
  const contactNames = SAMPLE_CONTACTS[0] ? [SAMPLE_CONTACTS[0].name] : [];

  const sendMessage = useCallback(
    async (text) => {
      const clean = typeof text === 'string' ? text.trim() : '';
      if (!clean || thinkingRef.current) return; // ignore empty or while Lumo is replying

      // 1. Show the child's message and start "thinking".
      const withUser = [...messagesRef.current, { role: 'user', text: clean }].slice(-MAX_MESSAGES);
      messagesRef.current = withUser;
      setMessages(withUser);
      thinkingRef.current = true;
      setIsThinking(true);
      setMood('talking');

      try {
        // 2. Ask the server (phone numbers are never sent, only the name).
        const data = await fetchReply(
          {
            messages: withUser,
            pet: { ...SAMPLE_PET, mood },
            parentTasks: SAMPLE_PARENT_TASKS,
            contactNames,
          },
          clean,
        );
        if (!mountedRef.current) return; // the screen went away while waiting

        // 3. Show Lumo's reply and react to it.
        const withPet = [...messagesRef.current, { role: 'pet', text: data.reply }].slice(-MAX_MESSAGES);
        messagesRef.current = withPet;
        setMessages(withPet);
        setMood(isMood(data.emotion) && data.emotion !== 'talking' ? data.emotion : 'happy');

        const activity = data.activityId ? getActivityById(data.activityId, SAMPLE_PARENT_TASKS) : null;
        if (activity) setSuggestedActivity(activity);

        if (data.suggestCall === true) {
          setSuggestCall(true);
          clearTimeout(callTimer.current);
          callTimer.current = setTimeout(() => setSuggestCall(false), SUGGEST_CALL_MS);
        }
      } finally {
        // Always end "thinking", even if something above goes wrong, so chat never gets stuck.
        thinkingRef.current = false;
        if (mountedRef.current) setIsThinking(false);
      }
    },
    // contactNames comes from fixed sample data, so it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mood],
  );

  const actions = useMemo(() => ({ ...STUB_ACTIONS, sendMessage }), [sendMessage]);

  return {
    isLoaded: true,
    pet,
    messages,
    isThinking,
    cooldowns: { feed: false, play: true, sleep: false }, // play shown "resting"
    suggestedActivity,
    parentTasks: SAMPLE_PARENT_TASKS,
    gameRoundsLeftToday: GAME_ROUNDS_PER_DAY - 1,   // one round already played
    doneToday: SAMPLE_DONE_TODAY,
    lastReward: SAMPLE_REWARD,
    contacts: SAMPLE_CONTACTS,
    suggestCall,
    actions,
  };
}

export { usePet };

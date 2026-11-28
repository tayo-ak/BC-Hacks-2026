'use client';

// lib/usePet.js — STUB VERSION (task 5)
//
// Returns pretend data in the exact shape agreed in lib/contract.js, so Dev A
// can build every screen now. The actions don't change anything yet; they just
// log to the browser console so you can check the buttons are wired up.
//
// Dev B will replace the insides later (task 10). The shape will NOT change,
// so screens built against this stub keep working.
//
// To test other looks, edit the sample data below (e.g. set mood: 'sad',
// glow: 15, isThinking: true, suggestedActivity: null, gameRoundsLeftToday: 0).

import { PET_NAME, GAME_ROUNDS_PER_DAY } from './contract';
import { GAME_ACTIVITIES } from './activities';

const SAMPLE_PET = {
  name: PET_NAME,
  glow: 72,          // from parent tasks (real life)
  friendship: 40,    // from caring + mini-games (in the app)
  level: 2,
  xp: 35,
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
  sendMessage: log('sendMessage'),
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

export default function usePet() {
  return {
    isLoaded: true,
    pet: SAMPLE_PET,
    messages: SAMPLE_MESSAGES,
    isThinking: false,
    cooldowns: { feed: false, play: true, sleep: false }, // play shown "resting"
    suggestedActivity: SAMPLE_SUGGESTED,
    parentTasks: SAMPLE_PARENT_TASKS,
    gameRoundsLeftToday: GAME_ROUNDS_PER_DAY - 1,   // one round already played
    doneToday: SAMPLE_DONE_TODAY,
    lastReward: SAMPLE_REWARD,
    contacts: SAMPLE_CONTACTS,
    suggestCall: false,
    actions: STUB_ACTIONS,
  };
}

export { usePet };

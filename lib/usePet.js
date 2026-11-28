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
// hunger: 15, isThinking: true, suggestedActivity: null).

import { PET_NAME, computeGlow } from './contract';

const SAMPLE_STATS = {
  name: PET_NAME,
  hunger: 70,
  energy: 60,
  happiness: 85,
  friendship: 40,
  level: 2,
  xp: 35,
  mood: 'happy',
};

// glow = average of hunger, energy and happiness (here: 72)
const SAMPLE_PET = { ...SAMPLE_STATS, glow: computeGlow(SAMPLE_STATS) };

const SAMPLE_MESSAGES = [
  { role: 'pet', text: `Hi! I'm ${PET_NAME}! I'm so happy to see you!` },
  { role: 'user', text: 'How are you?' },
  { role: 'pet', text: 'I feel great! Want to do something fun together?' },
  { role: 'user', text: "I'm bored" },
  { role: 'pet', text: 'Ooh, how about drawing a picture of me? 🎨' },
];

const SAMPLE_BUILTIN_ACTIVITY = {
  id: 'draw-pet',
  emoji: '🎨',
  title: 'Draw a picture of me',
  steps: ['Get paper and crayons', 'Draw me being happy', 'Show a grown-up!'],
  reward: 10,
  stat: 'happiness',
  source: 'builtin',
};

// Parent tasks are just a title + glow or friendship. The rest is filled in.
const SAMPLE_PARENT_TASKS = [
  { id: 'parent-1', emoji: '⭐', title: 'Brush your teeth', steps: [], reward: 10, stat: 'glow', source: 'parent' },
  { id: 'parent-2', emoji: '⭐', title: 'Tidy your toys', steps: [], reward: 10, stat: 'glow', source: 'parent' },
  { id: 'parent-3', emoji: '💛', title: 'Give someone a hug', steps: [], reward: 10, stat: 'friendship', source: 'parent' },
];

const SAMPLE_CONTACTS = [
  // 555 numbers are fake, safe for testing.
  { id: 'contact-1', name: 'Mum', emoji: '👩', phone: '+16045550101' },
  { id: 'contact-2', name: 'Dad', emoji: '👨', phone: '+16045550102' },
];

const SAMPLE_DONE_TODAY = [
  { id: 'parent-2', emoji: '⭐', title: 'Tidy your toys', at: Date.now() - 60 * 60 * 1000 },
];

const SAMPLE_REWARD = { amount: 10, label: 'friendship', bar: 'friendship', at: Date.now() };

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
    suggestedActivity: SAMPLE_BUILTIN_ACTIVITY,
    parentTasks: SAMPLE_PARENT_TASKS,
    doneToday: SAMPLE_DONE_TODAY,
    lastReward: SAMPLE_REWARD,
    contacts: SAMPLE_CONTACTS,
    suggestCall: false,
    actions: STUB_ACTIONS,
  };
}

export { usePet };

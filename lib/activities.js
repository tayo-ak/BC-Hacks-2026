// lib/activities.js — the built-in activities (task 6).
//
// Glow comes from PARENT tasks (made on the parent page), not from this file.
// This file holds:
//   1. GAME_ACTIVITIES   the in-app mini-games, which grow friendship
//   2. PARENT_TASK_IDEAS one-tap ideas shown on the parent page
//   3. two helpers to find and pick activities
//
// Used by:
//   - "Give me an idea" button -> pickActivity()
//   - "I did it!" / end of a game round -> getActivityById()
//   - the chat API, to check an activityId from the AI is real -> getActivityById()

// ---------------------------------------------------------------------------
// 1. Mini-games (friendship)
// ---------------------------------------------------------------------------

export const GAME_ACTIVITIES = [
  {
    id: 'catch-the-glow',
    emoji: '✨',
    title: 'Catch the Glow',
    steps: ['Tap the light before it fades', 'Catch as many as you can', 'Beat your best score!'],
    reward: 10,
    stat: 'friendship',
    source: 'builtin',
    game: 'catch-the-glow',
  },
];

// Games kept in the repo but NOT shown yet (not suggested, not offered to the AI).
// Cloud Float (components/FloatGame.jsx) comes back later: issue #31.
export const LATER_GAMES = [
  {
    id: 'cloud-float',
    emoji: '☁️',
    title: 'Float through the clouds',
    steps: ['Tap to make me float up', 'Fly through the gaps', 'Catch the stars!'],
    reward: 10,
    stat: 'friendship',
    source: 'builtin',
    game: 'cloud-float',
  },
];

// ---------------------------------------------------------------------------
// 2. Ideas for parents (glow)
// ---------------------------------------------------------------------------
// Shown as tap-to-add buttons on the parent page, so parents don't have to
// think of tasks from scratch. Tapping one calls addParentTask(title).
// Rules: safe for ages 6–10, no special materials, kind wording.

export const PARENT_TASK_IDEAS = [
  'Do your homework',
  'Tidy your room',
  'Brush your teeth',
  'Read for 10 minutes',
  'Eat fruits and vegetables',
  'Make your bed',
];

// ---------------------------------------------------------------------------
// 3. Helpers
// ---------------------------------------------------------------------------

// Find one activity by its id, in the games AND the parent's tasks.
// Returns the activity, or null if nothing has that id.
//   getActivityById('catch-the-glow', [])  ->  { id: 'catch-the-glow', ... }
//   getActivityById('made-up-id', [])   ->  null
export function getActivityById(id, parentTasks = []) {
  // No real id given: nothing can match (stops an id-less task matching undefined).
  if (typeof id !== 'string' || !id) return null;
  // Put both lists together, then look for the first item whose id matches.
  const all = [...GAME_ACTIVITIES, ...parentTasks];
  return all.find((activity) => activity.id === id) ?? null;
}

// Pick one item from a list at random. Returns null for an empty list.
function pickRandom(list) {
  if (list.length === 0) return null;
  const index = Math.floor(Math.random() * list.length);
  return list[index];
}

// Choose what "Give me an idea" suggests:
//   1. a parent task not done today, if there is one   (glow)
//   2. otherwise a game, if there are rounds left today (friendship)
//   3. otherwise null (the pet says "You've done everything today!")
// doneToday comes from usePet(): [ { id, emoji, title, at } ]
export function pickActivity(parentTasks = [], doneToday = [], gameRoundsLeftToday = 0) {
  // The ids of everything finished today, e.g. ['parent-2', 'catch-the-glow'].
  const doneIds = doneToday.map((entry) => entry.id);

  // 1. Real life first: parent tasks the child hasn't done today.
  const tasksLeft = parentTasks.filter((task) => !doneIds.includes(task.id));
  if (tasksLeft.length > 0) return pickRandom(tasksLeft);

  // 2. Then a game, but only if there are rounds left today.
  if (gameRoundsLeftToday > 0) return pickRandom(GAME_ACTIVITIES);

  // 3. Nothing left to suggest today.
  return null;
}

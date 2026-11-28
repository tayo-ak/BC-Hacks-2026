// lib/contract.js — the shared agreement between Dev A (UI) and Dev B (logic).
//
// Audience: children in middle childhood, about 6–10. Parents use their own
// device (the /parent page) to add tasks and trusted contacts the child can call.
//
// FROZEN once Dev A and Dev B have both agreed. After that, only change it
// after agreeing out loud, and tell the team in the chat.

// ---------------------------------------------------------------------------
// The pet never dies
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Shared lists and numbers (import these, don't type the words by hand)
// ---------------------------------------------------------------------------

// Every mood the pet can be in. Each has an image: public/pet/<mood>.png
export const MOODS = ['happy', 'sad', 'hungry', 'sleepy', 'excited', 'talking'];

// The pet's four stats. All are 0–100 and HIGHER IS ALWAYS BETTER
// (hunger 100 = full tummy, energy 100 = wide awake).
export const STATS = ['hunger', 'energy', 'happiness', 'friendship'];

// The child only sees TWO bars:
//   glow       = the average of hunger, energy and happiness (how well the pet
//                is doing overall). Worked out by computeGlow() below.
//   friendship = shown as-is, grows from friendship tasks.
export const BARS = ['glow', 'friendship'];
export const GLOW_STATS = ['hunger', 'energy', 'happiness'];

// Which stat a task / activity raises when it's done.
// hunger, energy and happiness tasks fill the glow bar; friendship tasks fill
// the friend bar. 'glow' raises hunger, energy AND happiness by the reward,
// so the glow bar goes up by exactly the reward amount.
export const TASK_STATS = ['hunger', 'energy', 'happiness', 'friendship', 'glow'];
export const barForStat = (stat) => (stat === 'friendship' ? 'friendship' : 'glow');

export const STAT_MIN = 0;
export const STAT_MAX = 100;
export const STAT_FLOOR = 10;        // stats slowly go down but stop here
export const LOW_STAT = 25;          // UI makes the bar pulse red below this

export const XP_PER_LEVEL = 100;

export const ROLES = ['user', 'pet']; // who wrote a chat message

export const PET_NAME = 'Lumo';       // the pet's name (shown in the screen header)

export const ACTIVITY_SOURCES = ['builtin', 'parent'];

// Parent tasks are kept VERY simple: the parent types a short title and taps
// one of two choices (glow or friendship). That's it. No steps, no points to pick.
export const TASK_TITLE_MAX = 40;
export const PARENT_TASK_BARS = ['glow', 'friendship'];
export const PARENT_TASK_REWARD = 10;            // every parent task is worth the same
export const PARENT_TASK_EMOJI = { glow: '⭐', friendship: '💛' };  // picked for them
export const PARENT_TASKS_MAX = 10;

// Trusted contacts the child can call (added by a parent only).
export const CONTACTS_MAX = 4;
export const CONTACT_NAME_MAX = 20;

// Small helpers both sides can use.
export const isMood = (value) => MOODS.includes(value);
export const clampStat = (n) => Math.max(STAT_MIN, Math.min(STAT_MAX, Math.round(n)));
export const computeGlow = (pet) =>
  clampStat(GLOW_STATS.reduce((sum, stat) => sum + pet[stat], 0) / GLOW_STATS.length);

// ---------------------------------------------------------------------------
// Activity — built-in activities and parent tasks share this shape
// ---------------------------------------------------------------------------
//
// {
//   id,        // string, unique. Built-in: 'draw-pet'. Parent: 'parent-<timestamp>'
//   emoji,     // one emoji, makes the card easy to recognise at a glance
//   title,     // short, e.g. 'Brush your teeth'
//   steps,     // array of 0–3 short strings. Parent tasks: always [] (UI hides
//              // the steps list when it's empty)
//   reward,    // points added to `stat`. Parent tasks: always PARENT_TASK_REWARD
//   stat,      // one of TASK_STATS: which stat this raises
//              // Built-in, e.g. 'Dance party' -> 'happiness', 'Draw me' -> 'friendship'
//              // Parent tasks: only 'glow' or 'friendship'
//   source,    // 'builtin' (lib/activities.js) or 'parent' (made by a parent)
// }

// ---------------------------------------------------------------------------
// Contact — a trusted grown-up the child can call
// ---------------------------------------------------------------------------
//
// {
//   id,        // string, unique: 'contact-<timestamp>'
//   name,      // what the child sees, e.g. 'Mum', 'Grandpa'
//   emoji,     // e.g. '👩', makes the button easy to spot
//   phone,     // digits and an optional leading +, e.g. '+16045550123'
// }
//
// The UI turns a contact into a big "Call Mum" button using a tel: link
// (<a href={`tel:${phone}`}>). On a phone this opens the dialler with the
// number filled in. Laptops can't place calls.
//
// Only a parent can add, change or remove contacts. The child can only call.
// Phone numbers are NEVER sent to /api/chat or the AI.

// ---------------------------------------------------------------------------
// What usePet() returns (lib/usePet.js)
// ---------------------------------------------------------------------------
//
// const {
//   isLoaded,          // false for a moment on page load while saved data is read.
//                      // UI shows a simple loading state until it's true.
//
//   pet: {
//     name,            // string
//     hunger,          // 0–100, higher = better (never below STAT_FLOOR)
//     energy,          // 0–100
//     happiness,       // 0–100
//     glow,            // 0–100, computeGlow(pet). SHOWN as the glow bar
//     friendship,      // 0–100. SHOWN as the friend bar
//     level,           // whole number, starts at 1
//     xp,              // 0–99, goes back to 0 on level up
//     mood,            // one of MOODS
//   },
//
//   messages: [ { role, text } ],     // oldest first, at most 30 kept
//
//   isThinking,        // true while waiting for the AI. UI disables sending
//                      // and shows typing dots
//
//   cooldowns: { feed, play, sleep },  // true while that button is resting.
//                      // UI greys the button out. Nothing else to handle.
//
//   suggestedActivity, // null or an Activity. Shown on the activity card.
//
//   parentTasks,       // [ Activity ] made by a parent (source: 'parent')
//
//   doneToday,         // [ { id, emoji, title, at } ] activities finished today,
//                      // newest first. 'at' is a timestamp (ms). For the parent area.
//
//   lastReward,        // null or { amount, label, bar, at }
//                      // label: the stat that went up, e.g. 'energy'
//                      // bar: the bar that grew, 'glow' or 'friendship'
//                      // e.g. { amount: 10, label: 'energy', bar: 'glow', at: 1732800000000 }
//                      // UI shows "+10 glow" / "+10 friendship"
//                      // UI plays the confetti whenever 'at' changes
//
//   contacts,          // [ Contact ] trusted grown-ups the child can call
//
//   suggestCall,       // true when the pet thinks the child might want a grown-up
//                      // (e.g. they said they're sad or scared). UI shows the
//                      // call buttons more prominently. Clears on its own.
//
//   actions: {
//     // Kid screens
//     feed(),                 // raises hunger.     These three return nothing;
//     play(),                 // raises happiness.  they just update the pet
//     sleep(),                // raises energy. The pet naps: mood is 'sleepy'
//                             // for a short while, then it wakes up
//     sendMessage(text),      // adds the child's message, then the pet's reply
//     requestActivity(),      // "Give me an idea": suggests a parent task not done
//                             // today if there is one, otherwise a built-in one
//     completeActivity(id),   // "I did it!": adds the reward to the task's stat,
//                             // plus XP, and clears the suggestion
//
//     // Parent page only (/parent, on the parent's device), never on kid screens
//     addParentTask(title, bar),
//                             // e.g. addParentTask('Brush your teeth', 'glow')
//                             // bar is 'glow' or 'friendship' (default 'glow').
//                             // Everything else (id, emoji, steps, reward,
//                             // source) is filled in for you. Long titles are cut.
//     removeParentTask(id),
//     addContact({ name, emoji, phone }),     // id filled in for you; phone is
//                             // cleaned to digits and +. Ignored if CONTACTS_MAX reached.
//     removeContact(id),
//
//     // Hidden
//     reset(),                // back to a brand-new pet (for rehearsals).
//                             // Keeps parent tasks and contacts.
//   },
// } = usePet();

// ---------------------------------------------------------------------------
// Parent page (/parent)
// ---------------------------------------------------------------------------
// Parents use their own device, so there is no PIN: the kid screens have no
// link to /parent at all. The parent page uses the same usePet() hook, but
// only shows parentTasks, contacts, doneToday and the parent actions.
//
// OPEN (decide with the team): how parent data reaches the child's device.
//   A. Demo in the same browser: /parent in a second tab shares saved data.
//      No database. Real phone-to-device sync pitched as the next step.
//   B. Real sync: child device shows a pairing code, parent enters it on
//      their phone, data stored online (e.g. Upstash Redis on Vercel).
//      Needs a database + extra API routes.
// The usePet() shape above stays the same either way.

// ---------------------------------------------------------------------------
// The chat API (app/api/chat/route.js, Dev B)
// ---------------------------------------------------------------------------
//
// POST /api/chat
//
//   sends:    { messages, pet, parentTasks, contactNames }
//             // messages: same shape as above (the server only uses the last 10)
//             // pet: same shape as above
//             // parentTasks: same as above, so the pet can suggest them
//             // (contacts are NOT sent; only contactNames, e.g. ['Mum'],
//             //  so the pet can say "Want to call Mum?")
//             // contactNames: [ string ]
//
//   receives: { reply, emotion, activityId, suggestCall }
//             // suggestCall: true / false, see usePet() above
//             // reply: string, 1–3 short sentences in simple words for ages 6–11
//             // emotion: one of MOODS
//             // activityId: id of a built-in activity or a parent task, or null
//
// It never fails from the UI's point of view: if the AI is down or there's no
// key, it still answers with a friendly pre-written reply.

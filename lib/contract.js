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
// Bars slowly go down but stop at STAT_FLOOR. There is no death or game over.

// ---------------------------------------------------------------------------
// The two bars (the only stats)
// ---------------------------------------------------------------------------
//
//   GLOW        = real life. Grows ONLY from parent tasks (homework, tidying…).
//   FRIENDSHIP  = time with the pet in the app. Grows from caring for it
//                 (feed / play / nap buttons) and from mini-games.
//
// Both are 0–100, higher is better. Both drift down slowly over time but never
// below STAT_FLOOR.

export const STATS = ['glow', 'friendship'];
export const BARS = STATS;               // the two bars on the main screen

export const STAT_MIN = 0;
export const STAT_MAX = 100;
export const STAT_FLOOR = 10;            // bars slowly go down but stop here
export const LOW_STAT = 25;              // UI makes the bar pulse red below this

// ---------------------------------------------------------------------------
// Moods
// ---------------------------------------------------------------------------
// Each has an image: public/pet/<mood>.png
//   sleepy  -> the pet would like a nap (or is napping)
//   hungry  -> the pet would like food
//   sad     -> glow or friendship is low
//   happy   -> everything's fine
//   excited -> for 3 s after a reward
//   talking -> while waiting for a chat reply
export const MOODS = ['happy', 'sad', 'hungry', 'sleepy', 'excited', 'talking'];

// ---------------------------------------------------------------------------
// Caring for the pet (feed / play / nap buttons) -> friendship
// ---------------------------------------------------------------------------
export const CARE_ACTIONS = ['feed', 'play', 'sleep']; // 'sleep' = the NAP button (one press)
export const CARE_REWARD = 3;            // friendship per button press

// ---------------------------------------------------------------------------
// Timing: two speeds. 'demo' (default) makes everything visible in a 3-minute
// demo; 'real' is for everyday use. Pick with the URL: ?speed=real
// ---------------------------------------------------------------------------
//   driftEveryMs   both bars go down by 1 this often (never below STAT_FLOOR)
//   cooldownMs     a care button rests this long after a press
//   napMs          how long a nap lasts (mood 'sleepy')
//   hungryAfterMs  no Feed for this long -> mood 'hungry'
//   tiredAfterMs   no Nap for this long  -> mood 'sleepy'
//   excitedMs      mood 'excited' after a reward, a care press or a reset
//   chatMoodMs     how long the mood from a chat reply (e.g. 'sad') shows
export const TIMING = {
  demo: { driftEveryMs: 15_000, cooldownMs: 3_000, napMs: 8_000, hungryAfterMs: 75_000, tiredAfterMs: 120_000, excitedMs: 3_000, chatMoodMs: 6_000 },
  real: { driftEveryMs: 10 * 60_000, cooldownMs: 30_000, napMs: 2 * 60_000, hungryAfterMs: 3 * 3_600_000, tiredAfterMs: 6 * 3_600_000, excitedMs: 3_000, chatMoodMs: 30_000 },
};
export const DEFAULT_SPEED = 'demo';

// ---------------------------------------------------------------------------
// Mini-games -> friendship
// ---------------------------------------------------------------------------
// Each maps to a component in components/.
//   'catch-the-glow' -> components/games/CatchTheGlow.jsx  (props: onFinish(score))
//   (Cloud Float, components/FloatGame.jsx, is kept for later: issue #31)
export const GAMES = ['catch-the-glow'];
export const GAME_ROUNDS_PER_DAY = 3;    // keeps screen time healthy. After this,
                                         // the pet suggests a real-life task instead.

// ---------------------------------------------------------------------------
// Parent tasks -> glow
// ---------------------------------------------------------------------------
// VERY simple: the parent types a short title. That's it. Every parent task
// gives glow and is worth the same. The child taps "I did it!" (honour system).
export const TASK_TITLE_MAX = 40;
export const PARENT_TASK_REWARD = 10;
export const PARENT_TASK_EMOJI = '⭐';
export const PARENT_TASKS_MAX = 10;

// The ONE connected parent the child can call (set by the parent only).
export const CONTACTS_MAX = 1;
export const CONTACT_NAME_MAX = 20;

export const ROLES = ['user', 'pet'];    // who wrote a chat message
export const PET_NAME = 'Lumo';          // the pet's name
export const ACTIVITY_SOURCES = ['builtin', 'parent'];

// Small helpers both sides can use.
export const isMood = (value) => MOODS.includes(value);
// Moods a reply can end in. 'talking' is only the "waiting for a reply" face.
export const ANSWER_MOODS = MOODS.filter((m) => m !== 'talking');
// Any value → a valid answer mood (falls back to 'happy').
export const toAnswerMood = (value) => (ANSWER_MOODS.includes(value) ? value : 'happy');
// Not-a-number input (undefined, 'abc', NaN) becomes STAT_MIN, never NaN.
export const clampStat = (n) =>
  Number.isNaN(Number(n)) ? STAT_MIN : Math.max(STAT_MIN, Math.min(STAT_MAX, Math.round(Number(n))));

// ---------------------------------------------------------------------------
// Activity — games and parent tasks share this shape
// ---------------------------------------------------------------------------
//
// {
//   id,        // string, unique. Game: 'catch-the-glow'. Parent: 'parent-<timestamp>'
//   emoji,     // one emoji
//   title,     // short, e.g. 'Do your homework'
//   steps,     // array of 0–3 short strings (parent tasks: [], UI hides it)
//   reward,    // points added to `stat`
//   stat,      // 'glow' (parent tasks) or 'friendship' (games)
//   source,    // 'builtin' (games, lib/activities.js) or 'parent'
//   game,      // only on games: one of GAMES. The UI shows "Play" instead of
//              // "I did it!" and calls completeActivity(id) when the round ends.
// }

// ---------------------------------------------------------------------------
// Contact — the connected parent the child can call (only one)
// ---------------------------------------------------------------------------
//
// {
//   id,        // string, unique: 'contact-<timestamp>'
//   name,      // what the child sees, e.g. 'Mum', 'Grandpa'
//   emoji,     // e.g. '👩', makes the button easy to spot
//   phone,     // digits and an optional leading +, e.g. '+16045550123'
// }
//
// The kid screen shows ONE "Call" button for the connected parent (contacts[0])
// with a tel: link (<a href={`tel:${phone}`}>). On a phone this opens the
// dialler with the number filled in. Laptops can't place calls. Hidden when
// there's no contact. Adding a contact replaces the existing one.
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
//     glow,            // 0–100, SHOWN as the glow bar
//     friendship,      // 0–100, SHOWN as the friendship bar
//     mood,            // one of MOODS
//   },
//
//   messages: [ { role, text } ],     // oldest first, at most 30 kept
//
//   isThinking,        // true while waiting for the AI. UI disables sending
//                      // and shows typing dots
//
//   cooldowns: { feed, play, sleep },  // true while that button is resting.
//                      // UI greys the button out.
//
//   lastCare,          // null or { action, amount, at }: a Feed/Play/Nap press in the
//                      // last ~2 s. UI shows a short "+3 ♥" whenever 'at' changes.
//
//   suggestedActivity, // null or an Activity. Shown on the activity card.
//
//   parentTasks,       // [ Activity ] made by a parent
//
//   gameRoundsLeftToday, // 0–GAME_ROUNDS_PER_DAY. At 0 the UI disables "Play".
//
//   doneToday,         // [ { id, emoji, title, at } ] activities finished today,
//                      // newest first. 'at' is a timestamp (ms). For the parent page.
//
//   lastReward,        // null or { amount, bar, at }: a reward in the last ~2.5 s.
//                      // e.g. { amount: 10, bar: 'glow', at: 1732800000000 }
//                      // UI (RewardBurst) shows "+10 GLOW" / "+10 FRIEND" and confetti
//                      // whenever 'at' changes. Care presses don't set it (see lastCare).
//
//   contacts,          // [ Contact ], at most one: the connected parent
//
//   suggestCall,       // true when the pet thinks the child might want a grown-up
//                      // (e.g. they said they're sad or scared). UI shows the
//                      // call buttons more prominently. Clears on its own.
//
//   actions: {
//     // Kid screens: caring (each gives CARE_REWARD friendship, then rests)
//     feed(),                 // pet eats   (clears 'hungry')
//     play(),                 // pet plays  (happy dance: 'excited')
//     sleep(),                // NAP button: one press = a short nap (mood 'sleepy')
//
//     sendMessage(text),      // adds the child's message, then the pet's reply
//     requestActivity(),      // "Give me an idea": a parent task not done today if
//                             // there is one, otherwise a game (if rounds left)
//     completeActivity(id),   // "I did it!" (parent task) or round over (game):
//                             // adds the reward, clears the suggestion
//
//     // Parent page only (/parent, on the parent's device), never on kid screens
//     addParentTask(title),   // e.g. addParentTask('Do your homework')
//                             // Everything else is filled in. Long titles are cut.
//     removeParentTask(id),
//     addContact({ name, emoji, phone }),     // sets THE connected parent (replaces
//                             // any existing one); id filled in; phone cleaned to digits and +.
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
//             // contactNames: [ string ], e.g. ['Mum'], so the pet can say
//             //   "Want to call Mum?" in chat (phone numbers are NOT sent)
//
//   receives: { reply, emotion, activityId, suggestCall }
//             // reply: string, 1–3 short sentences in simple words for ages 6–10
//             // emotion: one of MOODS
//             // activityId: id of a game or a parent task, or null
//             // suggestCall: true / false, see usePet() above
//
// It never fails from the UI's point of view: if the AI is down or there's no
// key, it still answers with a friendly pre-written reply.

// lib/contract.js — the shared agreement between Dev A (UI) and Dev B (logic).
//
// Audience: children in middle childhood, about 6–10. Grown-ups use the /parent
// page (PIN-protected) to add tasks and see a privacy-safe daily summary.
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
//   'catch-the-glow' -> components/games/CatchTheGlow.jsx
//   'cloud-float'    -> components/games/CloudFloat.jsx
// Both take the same props: { onFinish(score), best, canPlay, note, onBack }.
// The Games tab shows a picker; the daily rounds are SHARED between the games.
export const GAMES = ['catch-the-glow', 'cloud-float'];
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

// ---------------------------------------------------------------------------
// Chat labels for the parent's daily summary (never the child's words)
// ---------------------------------------------------------------------------
// concern: why a grown-up might want to know. The parent sees the label + time only.
export const CONCERNS = ['upset', 'hurt', 'personal-info', 'unkind'];
export const CONCERN_LABELS = {
  upset: 'Upset or scared',
  hurt: 'Hurt or unwell',
  'personal-info': 'Shared personal info',
  unkind: 'Unkind words',
};
export const isConcern = (value) => CONCERNS.includes(value);
// Most serious first. When the keyword check and the AI disagree, the more serious wins.
const CONCERN_ORDER = ['hurt', 'upset', 'personal-info', 'unkind'];
export const mostSerious = (...values) => CONCERN_ORDER.find((c) => values.includes(c)) ?? null;

// topic: ONE word or phrase from this fixed list, or null. A fixed list (not free
// text) means a topic can never carry a name, place, school or number, even if
// the AI makes one up.
export const TOPICS = [
  'animals', 'pets', 'dinosaurs', 'nature', 'space', 'weather', 'outdoors',
  'school', 'homework', 'reading', 'books', 'stories', 'science', 'maths',
  'friends', 'family', 'feelings', 'kindness',
  'games', 'toys', 'sports', 'football', 'dancing', 'music', 'drawing', 'art',
  'food', 'cooking', 'sleep', 'jokes', 'movies', 'birthdays', 'holidays',
  'saying hi', 'about lumo',
];
// Any value → a topic from TOPICS, or null.
export function toTopic(value) {
  if (typeof value !== 'string') return null;
  const t = value.trim().toLowerCase().replace(/\s+/g, ' ');
  return TOPICS.includes(t) ? t : null;
}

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
// DECIDED for the demo: the SAME browser. The kid device runs in one window and
// /parent in another; they share saved data and stay in sync through the
// browser's `storage` event. Real phone-to-device sync is a pitch item only.
//
// The kid screens have no link to /parent. A demo-level 4-digit PIN guards it:
//   - first visit: the parent picks a PIN and types it twice;
//   - after that: PIN pad; a wrong PIN shakes gently, "Try again";
//   - saved as a SHA-256 hash in localStorage ('aiPet:parentPin:v1'), lib/parentPin.js.
//     Not real security (devtools can clear it); it keeps a child out.
//   - "Forgot PIN" deletes the PIN, the parent's tasks and today's summary.
//     The connected parent contact STAYS, so the kid's Call button keeps working.
//
// The parent page uses usePet() (parentTasks, doneToday, the parent actions) and
// useDayLog() (the daily summary, below). It never shows chat messages.

// ---------------------------------------------------------------------------
// Day log: the parent's daily summary (lib/dayLog.js)
// ---------------------------------------------------------------------------
// Saved under its own key ('aiPet:dayLog:v1'), separate from the pet, and
// emptied at local midnight (or by "Clear today"). Recorded after each chat reply.
// It holds labels and counts ONLY, never anything the child typed or said:
//
// {
//   day,      // 'YYYY-MM-DD' (local)
//   topics,   // [ string ] unique, oldest first, at most 10, each from TOPICS
//   moods,    // { happy: 3, sad: 1, ... } Lumo's mood in each chat reply
//   alerts,   // [ { category, at } ] newest first, at most 20. category: one of CONCERNS
// }
//
// "Activities done today" on the parent page comes from usePet().doneToday.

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
//   receives: { reply, emotion, activityId, suggestCall, topic, concern }
//             // reply: string, 1–3 short sentences in simple words for ages 6–10
//             // emotion: one of MOODS
//             // activityId: id of a game or a parent task, or null
//             // suggestCall: true / false, see usePet() above
//             // topic: one of TOPICS, or null (a fixed list, so it can never carry a
//             //   name, place or number). Null if personal info was shared.
//             // concern: one of CONCERNS, or null. Keyword checks on the server back
//             //   up the AI; the more serious of the two wins (mostSerious).
//
// It never fails from the UI's point of view: if the AI is down or there's no
// key, it still answers with a friendly pre-written reply.

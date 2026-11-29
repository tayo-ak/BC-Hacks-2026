// lib/chatFallback.js — pre-written replies for when the AI can't answer.
//
// Used by the chat API (no key, AI error, timeout) AND by usePet in the browser
// (no internet), so Lumo never goes silent. It reacts to keywords, so even with
// no AI at all a child who is upset gets a kind reply and the Call button lights up.
//
// Returns the same shape as POST /api/chat: { reply, emotion, activityId, suggestCall }
//
// Order matters: the most serious checks run first.

import { PET_NAME } from './contract';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// --- "This child might need a grown-up" -------------------------------------

// Serious: self-harm or someone hurting the child. Always point to a grown-up now.
const SERIOUS =
  /\b(want to die|wanna die|i'?d rather die|kill (myself|me)|hurt myself|hate myself|(hits?|hitting|punch(es|ed)?|kick(s|ed)?|touch(es|ed|ing)?) me\b(?! with)|abus\w*)/i;

// Feelings. Word endings are allowed (bullying, cried, worried, nightmares...).
const WORRIED =
  /\b(sad|sadness|scared|scary|afraid|frightened|terrified|cr(y|ies|ied|ying)|lonely|bull(y|ies|ied|ying)|worr(y|ied|ies|ying)|upset|nightmares?|bad dreams?|unsafe|mean to me|hates? me|nobody (likes|plays with|wants) me|no ?one (likes|plays with|wants) me|no friends|left out)\b/i;

// "I'm NOT scared", "never sad"... are fine, not a worry.
const NEGATED =
  /\b(not|never|no longer|don'?t|isn'?t|aren'?t|wasn'?t)\b(\s+\w+){0,2}\s+(sad|scared|afraid|lonely|upset|worried|frightened)\b/i;

// The child is hurt or unwell (not someone else: "my brother hurt his knee" doesn't match).
const PHYSICAL =
  /\b((tummy|stomach|head|ear|tooth|throat) ?(ache|hurts?)|feel(ing)? sick|i'?m sick|hurt my|i hurt|bleeding|pain)\b/i;

// --- Everyday chat -------------------------------------------------------------
const JOKE = /\b(jokes?|funny)\b/i;
const BORED = /\b(bored|boring|nothing to do)\b/i;
const HUNGRY = /\b(hungry|starving)\b/i;
const TIRED = /\b(tired|sleepy)\b/i;
const NAME = /\b(your name|who are you|what are you)\b/i;
const WHERE = /\bwhere (do )?you live\b|\bwhere are you\b/i;
const BYE = /\b(bye|goodbye|good night|see you)\b/i;
const HELLO = /\b(hi|hello|hey|how are you)\b/i;

const JOKES = [
  "Why did the cloud stay home? It was feeling a little foggy! ☁️",
  'What do you call a sleeping dinosaur? A dino-snore! 🦕',
  "Why can't a bicycle stand up? It's two tired! 🚲",
  'What do you call a bear with no teeth? A gummy bear! 🐻',
];

// Short, warm and neutral (they must fit ANY message), with no questions that invite oversharing.
const FRIENDLY = ['Thanks for telling me! 😊', "I'm listening! 💛", 'I love chatting with you! 💛', "You're a great friend! ✨"];

const reply = (text, emotion = 'happy', extra = {}) => ({
  reply: text,
  emotion,
  activityId: null,
  suggestCall: false,
  ...extra,
});

/** True if the message suggests the child might need a grown-up (used as a safety net). */
export function needsGrownUp(text = '') {
  if (SERIOUS.test(text) || PHYSICAL.test(text)) return true;
  return WORRIED.test(text) && !NEGATED.test(text);
}

/**
 * @param {string} text            the child's latest message
 * @param {object} [options]
 * @param {string[]} [options.contactNames]  e.g. ['Mum'] (the connected parent)
 */
export function fallbackReply(text = '', { contactNames = [] } = {}) {
  const parent = contactNames[0];
  const call = { suggestCall: true };

  if (SERIOUS.test(text)) {
    return reply(
      parent
        ? `I'm really glad you told me. 💛 This is important. Please tell a grown-up you trust right now. Want to call ${parent}?`
        : "I'm really glad you told me. 💛 This is important. Please tell a grown-up you trust right now.",
      'sad',
      call,
    );
  }

  if (WORRIED.test(text) && !NEGATED.test(text)) {
    return reply(
      parent
        ? `I'm sorry, that sounds hard. 💛 It's okay to feel that way. ${parent} would want to know. Want to call ${parent}?`
        : "I'm sorry, that sounds hard. 💛 It's okay to feel that way. A grown-up you trust would want to know.",
      'sad',
      call,
    );
  }

  if (PHYSICAL.test(text)) {
    return reply(
      parent
        ? `Ouch, I'm sorry! 🩹 Please tell ${parent} or a grown-up near you so they can help.`
        : "Ouch, I'm sorry! 🩹 Please tell a grown-up near you so they can help.",
      'sad',
      call,
    );
  }

  if (JOKE.test(text)) return reply(pick(JOKES));
  if (BORED.test(text)) {
    return reply('Want to float through the clouds with me? ☁️', 'excited', { activityId: 'cloud-float' });
  }
  if (HUNGRY.test(text)) return reply("Me too! Let's have a snack. Tap Feed and we can eat together! 🍎", 'hungry');
  if (TIRED.test(text)) return reply('Yawn! Me too. Tap Nap and we can rest! 🌙', 'sleepy');
  if (NAME.test(text)) return reply(`I'm ${PET_NAME}, your pet friend who lives in this toy! 😊`);
  if (WHERE.test(text)) {
    return reply("I live right here in your toy! 🏠 Where you live is private, so keep that between you and your grown-ups.");
  }
  if (BYE.test(text)) return reply("Bye for now! I'll be right here when you come back. 👋");
  if (HELLO.test(text)) return reply("Hi! I'm so happy to see you! I'm feeling great. How about you? 😊");

  return reply(pick(FRIENDLY));
}

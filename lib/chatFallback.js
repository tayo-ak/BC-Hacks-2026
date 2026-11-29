// lib/chatFallback.js — pre-written replies for when the AI can't answer.
//
// Used by the chat API (no key, AI error, timeout) AND by usePet in the browser
// (no internet), so Lumo never goes silent. It reacts to keywords, so even with
// no AI at all a child who is upset gets a kind reply and the Call button lights up.
//
// Returns the same shape as POST /api/chat:
//   { reply, emotion, activityId, suggestCall, topic, concern }
// topic / concern are LABELS for the parent's daily summary, never the child's words.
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

// The child shared something private: a phone number, an email, or where they
// live / their address / password. Checked on the child's ORIGINAL text.
//   Phone-shaped: 10+ digits in at most 4 groups, e.g. 6045550101, 604-555-0101,
//   (604) 555-0101, +1 604 555 0101. Counting ("1 2 3 4 5 6 7 8 9 10") and scores
//   ("100 200 300 points") don't count.
const NUMBER_RUN = /\+?\(?\d[\d\s().-]{5,}\d/g;
const looksLikePhone = (run) => {
  const digits = run.replace(/\D/g, '');
  // "a billion points" (1000000000) is a score, not a phone number
  return digits.length >= 10 && !/^[1-9]0+$/.test(digits) && (run.match(/\d+/g) ?? []).length <= 4;
};
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// "I live on a farm" / "my school is fun" are fine; an address or a school's name isn't.
const PRIVATE_WORDS = /\b(my (home )?address|my phone number|my password|i live at \d+|my school is called)\b/i;

// Unkind words. "stupid"/"idiot"/"shut up" anywhere; "dumb"/"ugly"/"loser" only when
// aimed at someone ("you're ugly"), so "the ugly duckling" and "I'm a loser at this
// game" are fine. (If the child is the one being called names, the AI's "upset"
// outranks "unkind" in the route.)
const UNKIND =
  /\b(stupid|idiot|shut up|i hate (you|him|her|them)|(you|you'?re|you are|he'?s|he is|she'?s|she is|they'?re|they are) (so |really |a |such a )?(dumb|ugly|loser))\b/i;

// Swear words, with common spellings ("fuuuck", "f**k", "sh!t", "shitty"). Whole words
// only, so "class", "hello", "assume", "scrap", "Scunthorpe" are fine.
const SWEAR = new RegExp(
  String.raw`\b(f+u+c+k+(s|ed|er|ers|ing|in)?|f[*@#]+c?k(ing)?|fck|motherf\w*|s+h+i+t+(s|ty|ting|head|hole)?|sh[*!1]t|bull ?shit|bitch(es|y)?|b[*!1]tch|bastards?|ass(hole)?s?|arse(hole)?s?|dick(head)?s?|cunts?|piss(ed)?|wtf|stfu|damn(it)?|dammit|god ?damn|crap(py)?|wankers?|twats?|hell)\b`,
  'i',
);

// Lumo's answer to a swear word: always the same, so it's clearly a rule.
export const SWEAR_REPLY = "That's not a good word. Let's use kind words! 💛";

// Clauses, so "I'm not sad but I'm scared" is judged part by part.
const CLAUSES = /\b(?:but|and|because|though)\b|[,.!?;]/i;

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
  topic: null,
  concern: null,
  ...extra,
});

/** A worried feeling that isn't negated in the same part of the sentence. */
const isWorried = (text) => text.split(CLAUSES).some((part) => part && WORRIED.test(part) && !NEGATED.test(part));

/** True if the message suggests the child might need a grown-up (used as a safety net). */
export function needsGrownUp(text = '') {
  return SERIOUS.test(text) || PHYSICAL.test(text) || isWorried(text);
}

/** True if the message has a swear word in it. */
export const hasSwearWord = (text = '') => SWEAR.test(text);

/** True if the child shared a phone number, email or where they live. */
export function hasPersonalInfo(text = '') {
  if (EMAIL.test(text) || PRIVATE_WORDS.test(text)) return true;
  return (text.match(NUMBER_RUN) ?? []).some(looksLikePhone);
}

/**
 * Keyword safety net for the parent's summary: one of CONCERNS, or null.
 * Most serious first (hurt > upset > personal-info > unkind). Used by the chat
 * route even when the AI answers.
 */
export function detectConcern(text = '') {
  if (SERIOUS.test(text) || PHYSICAL.test(text)) return 'hurt';
  if (isWorried(text)) return 'upset';
  if (hasPersonalInfo(text)) return 'personal-info';
  if (UNKIND.test(text) || hasSwearWord(text)) return 'unkind';
  return null;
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
      { ...call, concern: 'hurt' },
    );
  }

  if (isWorried(text)) {
    return reply(
      parent
        ? `I'm sorry, that sounds hard. 💛 It's okay to feel that way. ${parent} would want to know. Want to call ${parent}?`
        : "I'm sorry, that sounds hard. 💛 It's okay to feel that way. A grown-up you trust would want to know.",
      'sad',
      { ...call, topic: 'feelings', concern: 'upset' },
    );
  }

  if (PHYSICAL.test(text)) {
    return reply(
      parent
        ? `Ouch, I'm sorry! 🩹 Please tell ${parent} or a grown-up near you so they can help.`
        : "Ouch, I'm sorry! 🩹 Please tell a grown-up near you so they can help.",
      'sad',
      { ...call, concern: 'hurt' },
    );
  }

  // Swear words: the same gentle rule every time. (Sad, scared or hurt messages are
  // answered above first: a child who is upset and swears needs kindness more.)
  if (hasSwearWord(text)) return reply(SWEAR_REPLY, 'sad', { concern: 'unkind' });

  if (hasPersonalInfo(text)) {
    return reply(
      "Thanks for trusting me! 💛 That's private, so let's keep it just for you and your grown-ups.",
      'happy',
      { concern: 'personal-info' },
    );
  }

  if (UNKIND.test(text)) {
    return reply("Oh! Let's use kind words. 💛 Want to tell me something fun instead?", 'sad', { concern: 'unkind' });
  }

  if (JOKE.test(text)) return reply(pick(JOKES), 'happy', { topic: 'jokes' });
  if (BORED.test(text)) {
    return reply('Want to play Catch the Glow with me? ✨', 'excited', { activityId: 'catch-the-glow', topic: 'games' });
  }
  if (HUNGRY.test(text)) {
    return reply("Me too! Let's have a snack. Tap Feed and we can eat together! 🍎", 'hungry', { topic: 'food' });
  }
  if (TIRED.test(text)) return reply('Yawn! Me too. Tap Nap and we can rest! 🌙', 'sleepy', { topic: 'sleep' });
  if (NAME.test(text)) return reply(`I'm ${PET_NAME}, your pet friend who lives in this toy! 😊`, 'happy', { topic: 'about lumo' });
  if (WHERE.test(text)) {
    return reply("I live right here in your toy! 🏠 Where you live is private, so keep that between you and your grown-ups.");
  }
  if (BYE.test(text)) return reply("Bye for now! I'll be right here when you come back. 👋", 'happy', { topic: 'saying hi' });
  if (HELLO.test(text)) {
    return reply("Hi! I'm so happy to see you! I'm feeling great. How about you? 😊", 'happy', { topic: 'saying hi' });
  }

  return reply(pick(FRIENDLY));
}

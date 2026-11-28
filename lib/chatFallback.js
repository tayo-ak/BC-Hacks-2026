// lib/chatFallback.js — pre-written replies for when the AI can't answer.
//
// Used by the chat API (no key, AI error, timeout) AND by usePet in the browser
// (no internet), so Lumo never goes silent. It reacts to a few keywords, so even
// with no AI at all a sad child gets a kind reply and the Call button lights up.
//
// Returns the same shape as POST /api/chat: { reply, emotion, activityId, suggestCall }

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Words that mean the child might need a grown-up.
const WORRIED = /\b(sad|scared|afraid|frightened|hurt|hurts|pain|cry|crying|lonely|alone|bully|bullied|worried|upset|nightmare|unsafe|hit me)\b/i;
const BORED = /\b(bored|boring|nothing to do)\b/i;
const JOKE = /\bjokes?\b/i;
const HELLO = /\b(hi|hello|hey|how are you)\b/i;

const JOKES = [
  "Why did the cloud stay home? It was feeling a little foggy! ☁️",
  'What do you call a sleeping dinosaur? A dino-snore! 🦕',
  "Why can't a bicycle stand up? It's two tired! 🚲",
  'What do you call a bear with no teeth? A gummy bear! 🐻',
];

const FRIENDLY = [
  "That's so cool! Tell me more! 😊",
  'I love chatting with you! 💛',
  "Ooh, interesting! What else is on your mind?",
  "You're a great friend! ✨",
];

/**
 * @param {string} text            the child's latest message
 * @param {object} [options]
 * @param {string[]} [options.contactNames]  e.g. ['Mum'] (the connected parent)
 */
export function fallbackReply(text = '', { contactNames = [] } = {}) {
  const parent = contactNames[0];

  if (WORRIED.test(text)) {
    return {
      reply: parent
        ? `I'm sorry you feel that way. 💛 You can always talk to ${parent}. Want to call ${parent}?`
        : "I'm sorry you feel that way. 💛 Talking to a grown-up you trust can really help.",
      emotion: 'sad',
      activityId: null,
      suggestCall: true,
    };
  }

  if (BORED.test(text)) {
    return {
      reply: 'Want to float through the clouds with me? ☁️',
      emotion: 'excited',
      activityId: 'cloud-float',
      suggestCall: false,
    };
  }

  if (JOKE.test(text)) {
    return { reply: pick(JOKES), emotion: 'happy', activityId: null, suggestCall: false };
  }

  if (HELLO.test(text)) {
    return {
      reply: "Hi! I'm so happy to see you! I'm feeling great. How about you? 😊",
      emotion: 'happy',
      activityId: null,
      suggestCall: false,
    };
  }

  return { reply: pick(FRIENDLY), emotion: 'happy', activityId: null, suggestCall: false };
}

// Exported so the API can always light up the Call button for worrying words,
// even if the AI forgets to.
export const soundsWorried = (text = '') => WORRIED.test(text);

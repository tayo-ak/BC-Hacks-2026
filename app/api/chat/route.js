// app/api/chat/route.js — POST /api/chat (see "The chat API" in lib/contract.js)
//
//   sends:    { messages, pet, parentTasks, contactNames }
//   receives: { reply, emotion, activityId, suggestCall }
//
// Never fails from the UI's point of view: no key, an AI error, a timeout or a
// bad request all get a friendly pre-written reply (lib/chatFallback.js).
// The OpenAI key stays on the server (process.env), never sent to the browser.

import OpenAI from 'openai';
import { ROLES, isMood, clampStat } from '@/lib/contract';
import { getActivityById } from '@/lib/activities';
import { buildSystemPrompt } from '@/lib/prompt';
import { fallbackReply, needsGrownUp } from '@/lib/chatFallback';

export const maxDuration = 15; // seconds; the AI call itself gives up after 8

const AI_TIMEOUT_MS = 8000;
const HISTORY = 10; // only the last 10 messages go to the AI
const MAX_TEXT = 300; // characters per message
const MAX_REPLY = 300;
const MAX_BODY_BYTES = 32_000; // a real request is ~5 KB; anything bigger isn't from our app

// Phone-number-like runs of digits (7+ characters, e.g. 604-555-0101 or +16045550101).
// Hidden before anything goes to the AI, so a child's (or parent's) number never leaves.
const PHONE_LIKE = /\+?\d[\d\s().-]{5,}\d/g;
const hideNumbers = (text) => text.replace(PHONE_LIKE, '[number hidden]');

// ---------------------------------------------------------------------------
// Clean up whatever the browser sent. Never trust it.
// ---------------------------------------------------------------------------
function cleanRequest(body) {
  const b = body && typeof body === 'object' ? body : {};

  const messages = (Array.isArray(b.messages) ? b.messages : [])
    .filter((m) => m && ROLES.includes(m.role) && typeof m.text === 'string' && m.text.trim())
    .slice(-HISTORY)
    .map((m) => ({ role: m.role, text: hideNumbers(m.text.trim().slice(0, MAX_TEXT)) }));

  const p = b.pet && typeof b.pet === 'object' ? b.pet : {};
  const pet = {
    glow: clampStat(Number(p.glow) || 0),
    friendship: clampStat(Number(p.friendship) || 0),
    mood: isMood(p.mood) ? p.mood : 'happy',
  };

  const parentTasks = (Array.isArray(b.parentTasks) ? b.parentTasks : [])
    .filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string')
    .slice(0, 10)
    .map((t) => ({ id: t.id.slice(0, 60), title: hideNumbers(t.title.slice(0, 40)) }));

  // Names only: anything with a digit in it isn't a name (and could be a phone number).
  const contactNames = (Array.isArray(b.contactNames) ? b.contactNames : [])
    .filter((n) => typeof n === 'string' && n.trim() && !/\d/.test(n))
    .slice(0, 4)
    .map((n) => n.trim().slice(0, 20));

  return { messages, pet, parentTasks, contactNames };
}

// ---------------------------------------------------------------------------
// Make sure the AI's answer matches the contract; fix anything invalid.
// Returns null if there's no usable reply at all.
// ---------------------------------------------------------------------------
function cleanAiAnswer(raw, parentTasks, lastUserText) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data.reply !== 'string' || !data.reply.trim()) return null;

  const activityId =
    typeof data.activityId === 'string' && getActivityById(data.activityId, parentTasks)
      ? data.activityId
      : null;

  return {
    reply: data.reply.trim().slice(0, MAX_REPLY),
    // 'talking' is the "waiting for a reply" face, so it's never a valid answer mood.
    emotion: isMood(data.emotion) && data.emotion !== 'talking' ? data.emotion : 'happy',
    activityId,
    // Safety net: worrying words always light up the Call button, even if the AI forgets.
    suggestCall: data.suggestCall === true || needsGrownUp(lastUserText),
  };
}

export async function POST(request) {
  let req = { messages: [], pet: { glow: 0, friendship: 0, mood: 'happy' }, parentTasks: [], contactNames: [] };
  try {
    // Check the header first (cheap), then the real size (the header can be missing).
    if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) throw new Error('too big');
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) throw new Error('too big');
    req = cleanRequest(JSON.parse(raw));
  } catch {
    // Bad or missing JSON: fall through to a friendly reply.
  }

  const lastUserText = [...req.messages].reverse().find((m) => m.role === 'user')?.text ?? '';
  const fallback = () => Response.json(fallbackReply(lastUserText, { contactNames: req.contactNames }));

  const apiKey = process.env.OPENAI_API_KEY;
  // No key, or nothing from the child to answer: don't call the AI.
  if (!apiKey || !lastUserText) return fallback();

  try {
    const client = new OpenAI({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: 0 });

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      max_completion_tokens: 200,
      temperature: 0.7,
      messages: [
        { role: 'system', content: buildSystemPrompt(req) },
        ...req.messages.map((m) => ({
          role: m.role === 'pet' ? 'assistant' : 'user',
          content: m.text,
        })),
      ],
    });

    const answer = cleanAiAnswer(completion.choices?.[0]?.message?.content ?? '', req.parentTasks, lastUserText);
    return answer ? Response.json(answer) : fallback();
  } catch (error) {
    // Log the reason only: never the key (OpenAI's error message can echo part of it)
    // and never the child's messages.
    console.error('[api/chat] AI failed, using fallback:', error?.name, error?.status ?? '', error?.code ?? '');
    return fallback();
  }
}

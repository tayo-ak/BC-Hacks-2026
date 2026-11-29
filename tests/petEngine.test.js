// Unit tests for lib/petEngine.js (the pet's rules, pure functions with an explicit `now`).

import { describe, it, expect } from 'vitest';
import * as E from '@/lib/petEngine';
import { CARE_REWARD, GAME_ROUNDS_PER_DAY, LOW_STAT, PARENT_TASKS_MAX, STAT_FLOOR, TIMING } from '@/lib/contract';
import { GAME_ACTIVITIES } from '@/lib/activities';

const T = TIMING.demo;
const NOW = new Date(2026, 10, 28, 10, 0, 0).getTime();
const fresh = () => E.createPet(NOW);
const GAME_ID = GAME_ACTIVITIES[0].id;

describe('createPet / resetPet', () => {
  it('starts with a greeting, seeded parent tasks and ONE parent contact', () => {
    const p = fresh();
    expect(p.messages).toEqual([{ role: 'pet', text: E.GREETING }]);
    expect(p.parentTasks.length).toBeGreaterThan(0);
    expect(new Set(p.parentTasks.map((t) => t.id)).size).toBe(p.parentTasks.length); // unique ids
    expect(p.parentTasks.every((t) => t.stat === 'glow' && t.source === 'parent')).toBe(true);
    expect(p.contacts).toHaveLength(1);
    expect(p.day).toBe('2026-11-28');
  });

  it('reset keeps parent tasks and contact, everything else is new', () => {
    let p = E.addParentTask(fresh(), 'Feed the cat', NOW);
    p = E.care({ ...p, friendship: 90, messages: [...p.messages, { role: 'user', text: 'hi' }] }, 'feed', NOW, T);
    const r = E.resetPet(p, NOW + 1000);
    expect(r.parentTasks).toEqual(p.parentTasks);
    expect(r.contacts).toEqual(p.contacts);
    expect(r.messages).toHaveLength(1);
    expect(r.friendship).toBe(fresh().friendship);
    expect(E.cooldownsAt(r, NOW + 1000).feed).toBe(false);
    expect(E.moodAt(r, NOW + 1000, {}, T)).toBe('excited'); // visible sign that the reset worked
  });
});

describe('tick: drift + day rollover', () => {
  it('both bars drop 1 per drift interval, never below STAT_FLOOR', () => {
    const p = fresh();
    expect(E.tick(p, NOW + T.driftEveryMs - 1, T)).toBe(p); // nothing yet: same object
    const after3 = E.tick(p, NOW + 3 * T.driftEveryMs, T);
    expect(after3.glow).toBe(p.glow - 3);
    expect(after3.friendship).toBe(p.friendship - 3);
    const muchLater = E.tick(p, NOW + 1000 * T.driftEveryMs, T);
    expect(muchLater.glow).toBe(STAT_FLOOR);
    expect(muchLater.friendship).toBe(STAT_FLOOR);
  });

  it('keeps the remainder (no time lost between ticks)', () => {
    const p = fresh();
    const a = E.tick(p, NOW + 1.5 * T.driftEveryMs, T);
    const b = E.tick(a, NOW + 2 * T.driftEveryMs, T);
    expect(b.glow).toBe(p.glow - 2);
  });

  it('a new day clears today\'s list and the game rounds', () => {
    let p = E.completeActivity(fresh(), fresh().parentTasks[0].id, NOW, T);
    p = { ...p, gameRoundsUsed: 2 };
    const tomorrow = new Date(2026, 10, 29, 7, 0, 0).getTime();
    const next = E.rollDay(p, tomorrow);
    expect(next.doneToday).toEqual([]);
    expect(next.gameRoundsUsed).toBe(0);
    expect(next.day).toBe('2026-11-29');
    expect(E.rollDay(next, tomorrow)).toBe(next);
  });
});

describe('care: Feed / Play / Nap', () => {
  it('gives friendship (never glow) and starts a cooldown', () => {
    for (const action of ['feed', 'play', 'sleep']) {
      const p = fresh();
      const next = E.care(p, action, NOW, T);
      expect(next.friendship).toBe(p.friendship + CARE_REWARD);
      expect(next.glow).toBe(p.glow);
      expect(E.cooldownsAt(next, NOW)[action]).toBe(true);
      expect(E.cooldownsAt(next, NOW + T.cooldownMs)[action]).toBe(false);
    }
  });

  it('is ignored while resting, and for unknown actions', () => {
    const p = E.care(fresh(), 'feed', NOW, T);
    expect(E.care(p, 'feed', NOW + 1000, T)).toBe(p);
    expect(E.care(p, 'dance', NOW, T)).toBe(p);
  });

  it('friendship never goes above 100', () => {
    expect(E.care({ ...fresh(), friendship: 99 }, 'play', NOW, T).friendship).toBe(100);
  });

  it('Nap shows sleepy even right after a chat reply (the chat mood must not hide it)', () => {
    const chatted = E.applyChatReply(fresh(), { emotion: 'happy' }, NOW, T);
    const napping = E.care(chatted, 'sleep', NOW + 500, T);
    expect(E.moodAt(napping, NOW + 1000, {}, T)).toBe('sleepy');
  });

  it('records the last care press (for the "+3 ♥" pop)', () => {
    expect(E.care(fresh(), 'play', NOW, T).lastCare).toEqual({ action: 'play', amount: CARE_REWARD, at: NOW });
  });

  it('Nap = sleepy for napMs; Feed/Play wake the pet up', () => {
    const napping = E.care(fresh(), 'sleep', NOW, T);
    expect(E.moodAt(napping, NOW + 1000, {}, T)).toBe('sleepy');
    expect(E.moodAt(napping, NOW + T.napMs + 1, {}, T)).not.toBe('sleepy');
    const fed = E.care(napping, 'feed', NOW + 2000, T);
    expect(E.moodAt(fed, NOW + 2000 + T.excitedMs + 1, {}, T)).not.toBe('sleepy');
  });
});

describe('moodAt (priority)', () => {
  const p = fresh();
  it('talking while thinking beats everything', () => {
    expect(E.moodAt({ ...p, excitedUntil: NOW + 5000, napUntil: NOW + 5000 }, NOW, { thinking: true }, T)).toBe('talking');
  });
  it('excited for a moment after a care press or reward', () => {
    const fed = E.care(p, 'feed', NOW, T);
    expect(E.moodAt(fed, NOW + 100, {}, T)).toBe('excited');
    expect(E.moodAt(fed, NOW + T.excitedMs + 1, {}, T)).toBe('happy');
  });
  it('a chat mood shows for a while, then fades', () => {
    const s = E.applyChatReply(p, { emotion: 'sad' }, NOW, T);
    expect(E.moodAt(s, NOW + 100, {}, T)).toBe('sad');
    expect(E.moodAt(s, NOW + T.chatMoodMs + 1, {}, T)).toBe('happy');
    expect(E.applyChatReply(p, { emotion: 'talking' }, NOW, T).chatMood).toBeNull();
  });
  it('hungry when not fed for a while; sleepy when no nap for a while', () => {
    expect(E.moodAt(p, NOW + T.hungryAfterMs + 1, {}, T)).toBe('hungry');
    const fedLater = { ...p, lastFedAt: NOW + T.tiredAfterMs };
    expect(E.moodAt(fedLater, NOW + T.tiredAfterMs + 1, {}, T)).toBe('sleepy');
  });
  it('sad when a bar is low; happy otherwise', () => {
    expect(E.moodAt({ ...p, glow: LOW_STAT - 1 }, NOW, {}, T)).toBe('sad');
    expect(E.moodAt({ ...p, friendship: LOW_STAT - 1 }, NOW, {}, T)).toBe('sad');
    expect(E.moodAt(p, NOW, {}, T)).toBe('happy');
  });
});

describe('completeActivity', () => {
  it('parent task → GLOW (once per day), recorded in doneToday with a reward', () => {
    const p = fresh();
    const task = p.parentTasks[0];
    const done = E.completeActivity(p, task.id, NOW, T);
    expect(done.glow).toBe(Math.min(100, p.glow + task.reward));
    expect(done.friendship).toBe(p.friendship);
    expect(done.doneToday[0]).toEqual({ id: task.id, emoji: task.emoji, title: task.title, at: NOW });
    expect(done.lastReward).toEqual({ amount: task.reward, bar: 'glow', at: NOW });
    expect(E.completeActivity(done, task.id, NOW + 1, T)).toBe(done); // no double glow
  });

  it('game → FRIENDSHIP, limited to GAME_ROUNDS_PER_DAY rounds', () => {
    let p = fresh();
    for (let i = 0; i < GAME_ROUNDS_PER_DAY; i++) p = E.completeActivity(p, GAME_ID, NOW + i, T);
    expect(E.gameRoundsLeft(p)).toBe(0);
    expect(p.friendship).toBe(Math.min(100, fresh().friendship + GAME_ROUNDS_PER_DAY * GAME_ACTIVITIES[0].reward));
    expect(p.glow).toBe(fresh().glow);
    expect(E.completeActivity(p, GAME_ID, NOW + 100, T)).toBe(p); // no rounds left
  });

  it('unknown id does nothing; a suggestion is cleared once done', () => {
    const p = fresh();
    expect(E.completeActivity(p, 'nope', NOW, T)).toBe(p);
    const suggested = E.requestActivity(p);
    const done = E.completeActivity(suggested, suggested.suggestedActivity.id, NOW, T);
    expect(done.suggestedActivity).toBeNull();
  });

  it('Glow can only come from parent tasks (a non-parent "glow" activity is ignored)', () => {
    const p = fresh();
    const sneaky = { ...p, parentTasks: [...p.parentTasks, { id: 'x', title: 'x', emoji: '⭐', reward: 50, stat: 'glow', source: 'builtin' }] };
    expect(E.completeActivity(sneaky, 'x', NOW, T)).toBe(sneaky);
  });
});

describe('requestActivity / messages', () => {
  it('suggests an unfinished parent task first, then a game, then "all done"', () => {
    let p = fresh();
    const first = E.requestActivity(p);
    expect(first.suggestedActivity.source).toBe('parent');
    for (const t of p.parentTasks) p = E.completeActivity(p, t.id, NOW, T);
    expect(E.requestActivity(p).suggestedActivity.game).toBeTruthy();
    p = { ...p, gameRoundsUsed: GAME_ROUNDS_PER_DAY };
    const none = E.requestActivity(p);
    expect(none.suggestedActivity).toBeNull();
    expect(none.messages.at(-1).text).toMatch(/done everything/);
  });

  it('keeps at most 30 messages', () => {
    let p = fresh();
    for (let i = 0; i < 40; i++) p = E.addMessage(p, { role: 'user', text: `m${i}` });
    expect(p.messages).toHaveLength(E.MAX_MESSAGES);
    expect(p.messages.at(-1).text).toBe('m39');
  });
});

describe('parent actions', () => {
  it('adds tasks (trimmed, max 40 chars, max PARENT_TASKS_MAX) and removes them', () => {
    let p = { ...fresh(), parentTasks: [] };
    p = E.addParentTask(p, `  ${'x'.repeat(60)}  `, NOW);
    expect(p.parentTasks[0].title).toHaveLength(40);
    expect(E.addParentTask(p, '   ', NOW)).toBe(p);
    for (let i = 0; i < 20; i++) p = E.addParentTask(p, `task ${i}`, NOW);
    expect(p.parentTasks).toHaveLength(PARENT_TASKS_MAX);
    const id = p.parentTasks[0].id;
    expect(E.removeParentTask(p, id).parentTasks.some((t) => t.id === id)).toBe(false);
    expect(E.removeParentTask(p, 'nope')).toBe(p);
  });

  it('contact: ONE connected parent, replaced on add; phone cleaned; invalid ignored', () => {
    let p = E.addContact(fresh(), { name: '  Dad  ', emoji: '👨', phone: '+1 (604) 555-0102' }, NOW);
    expect(p.contacts).toEqual([{ id: `contact-${NOW}`, name: 'Dad', emoji: '👨', phone: '+16045550102' }]);
    expect(E.addContact(p, { name: '', phone: '123' }, NOW)).toBe(p);
    expect(E.addContact(p, { name: 'X', phone: 'abc' }, NOW)).toBe(p);
    expect(E.removeContact(p, p.contacts[0].id).contacts).toEqual([]);
  });
});

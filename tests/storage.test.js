// Unit tests for lib/storage.js: saving/loading never crashes, bad data is cleaned up.

import { describe, it, expect } from 'vitest';
import { STORAGE_KEY, loadState, saveState, sanitize } from '@/lib/storage';
import { createPet, GREETING } from '@/lib/petEngine';

const NOW = new Date(2026, 10, 28, 10, 0, 0).getTime();

/** A tiny in-memory localStorage. */
function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    data,
  };
}

describe('save + load', () => {
  it('round-trips a pet', () => {
    const storage = memoryStorage();
    const pet = { ...createPet(NOW), glow: 42 };
    saveState(pet, storage);
    expect(loadState(NOW, storage)).toMatchObject({ glow: 42, contacts: pet.contacts, parentTasks: pet.parentTasks });
  });

  it('nothing saved / broken JSON / not ours → null (start fresh)', () => {
    expect(loadState(NOW, memoryStorage())).toBeNull();
    expect(loadState(NOW, memoryStorage({ [STORAGE_KEY]: '{oops' }))).toBeNull();
    expect(loadState(NOW, memoryStorage({ [STORAGE_KEY]: '{"version":99}' }))).toBeNull();
    expect(loadState(NOW, memoryStorage({ [STORAGE_KEY]: '[1,2,3]' }))).toBeNull();
  });

  it('never throws, even if storage itself throws', () => {
    const angry = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(loadState(NOW, angry)).toBeNull();
    expect(() => saveState(createPet(NOW), angry)).not.toThrow();
    expect(loadState(NOW, null)).toBeNull();
  });
});

describe('sanitize', () => {
  it('fills anything missing from a brand-new pet', () => {
    const s = sanitize({ version: 1 }, NOW);
    expect(s.messages).toEqual([{ role: 'pet', text: GREETING }]);
    expect(s.cooldownUntil).toEqual({ feed: 0, play: 0, sleep: 0 });
    expect(s.glow).toBe(createPet(NOW).glow);
  });

  it('cleans wrong types, out-of-range bars, bad messages and extras', () => {
    const s = sanitize(
      {
        version: 1,
        glow: 500,
        friendship: 'lots',
        messages: [{ role: 'system', text: 'x' }, { role: 'user', text: '  ' }, { role: 'pet', text: 'ok' }, 5],
        parentTasks: [{ id: 'p1', title: 'Tidy', stat: 'friendship' }, { title: 'no id' }, null],
        contacts: [{ id: 'c1', name: 'Mum', phone: '+1' }, { id: 'c2', name: 'Dad', phone: '+2' }],
        lastReward: { amount: 10, bar: 'hacked', at: 1 },
        chatMood: 'furious',
        suggestedActivity: { id: 'evil' },
      },
      NOW,
    );
    expect(s.glow).toBe(100);
    expect(s.friendship).toBe(createPet(NOW).friendship);
    expect(s.messages).toEqual([{ role: 'pet', text: 'ok' }]);
    expect(s.parentTasks).toEqual([expect.objectContaining({ id: 'p1', title: 'Tidy', stat: 'glow', source: 'parent' })]);
    expect(s.contacts).toHaveLength(1); // one connected parent
    expect(s.lastReward).toBeNull();
    expect(s.chatMood).toBeNull();
    expect(s.suggestedActivity).toBeNull();
  });

  it('keeps the current suggestion (looked up again by id), drops it if the task is gone', () => {
    const pet = createPet(NOW);
    const task = pet.parentTasks[0];
    expect(sanitize({ ...pet, suggestedActivity: { id: task.id } }, NOW).suggestedActivity).toEqual(task);
    const withoutTask = { ...pet, parentTasks: pet.parentTasks.slice(1), suggestedActivity: { id: task.id } };
    expect(sanitize(withoutTask, NOW).suggestedActivity).toBeNull();
  });

  it('every task is worth the contract amount; duplicate ids removed; future times capped', () => {
    const s = sanitize(
      {
        version: 1,
        parentTasks: [{ id: 'a', title: 'A', reward: -50 }, { id: 'a', title: 'A again' }, { id: 'b', title: 'B', reward: 999 }],
        lastFedAt: NOW + 10 * 3_600_000,
        lastDriftAt: NOW + 10 * 3_600_000,
      },
      NOW,
    );
    expect(s.parentTasks.map((t) => [t.id, t.reward])).toEqual([['a', 10], ['b', 10]]);
    expect(s.lastFedAt).toBe(NOW);
    expect(s.lastDriftAt).toBe(NOW);
  });

  it('keeps at most 30 messages', () => {
    const messages = Array.from({ length: 50 }, (_, i) => ({ role: 'user', text: `m${i}` }));
    const s = sanitize({ version: 1, messages }, NOW);
    expect(s.messages).toHaveLength(30);
    expect(s.messages.at(-1).text).toBe('m49');
  });

  it('tasks waiting for the parent: only real tasks, once each, never already done; lastRejected checked', () => {
    const s = sanitize(
      {
        version: 1,
        parentTasks: [{ id: 'a', title: 'Make your bed' }, { id: 'b', title: 'Read' }],
        doneToday: [{ id: 'b', title: 'Read', at: NOW }],
        pendingToday: [{ id: 'a', at: 5 }, { id: 'a', at: 6 }, { id: 'b', at: 7 }, { id: 'gone', at: 8 }, 'junk', null],
        lastRejected: { id: 'a', title: 'Make your bed', at: 9 },
      },
      NOW,
    );
    expect(s.pendingToday).toEqual([{ id: 'a', at: 5 }]);
    expect(s.lastRejected).toEqual({ id: 'a', title: 'Make your bed', at: 9 });
    expect(sanitize({ version: 1, lastRejected: { id: 3 } }, NOW).lastRejected).toBeNull();
    expect(sanitize({ version: 1 }, NOW)).toMatchObject({ pendingToday: [], lastRejected: null }); // older saves
  });

  it('Glow counters: free chats used is a whole number ≥ 0, and a paid round never survives a refresh', () => {
    expect(sanitize({ version: 1, chatsUsed: 7, roundOpen: true, glow: 0 }, NOW)).toMatchObject({ chatsUsed: 7, roundOpen: false, glow: 0 });
    for (const bad of [-3, 'lots', null, NaN]) expect(sanitize({ version: 1, chatsUsed: bad }, NOW).chatsUsed).toBe(0);
    expect(sanitize({ version: 1, chatsUsed: 2.7 }, NOW).chatsUsed).toBe(2);
    expect(sanitize({ version: 1 }, NOW).chatsUsed).toBe(0); // older saves (before Glow was a currency)
  });
});

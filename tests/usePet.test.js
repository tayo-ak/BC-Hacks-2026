// @vitest-environment jsdom
// Hook tests for usePet() (lib/usePet.js + lib/petStore.js): chat, care buttons,
// cooldowns, saving, syncing between tabs, reset. Timers and Date are faked.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import usePet from '@/lib/usePet';
import { resetStoreForTests } from '@/lib/petStore';
import { STORAGE_KEY } from '@/lib/storage';
import { CARE_REWARD, GLOW, STAT_FLOOR, TIMING } from '@/lib/contract';
import { GREETING, createPet } from '@/lib/petEngine';
import { DAY_LOG_KEY } from '@/lib/dayLog';

const T = TIMING.demo;
const ok = (data) => Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
const aiReply = (extra = {}) => ({ reply: 'Hello friend!', emotion: 'excited', activityId: null, suggestCall: false, ...extra });

function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

let fetchMock;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 28, 10, 0, 0));
  window.localStorage.clear();
  resetStoreForTests();
  fetchMock = vi.fn(() => ok(aiReply()));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  resetStoreForTests();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const setup = () => renderHook(() => usePet());
const send = async (result, text) => {
  await act(async () => {
    await result.current.actions.sendMessage(text);
  });
};
const advance = (ms) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const saved = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY));

// --- loading ------------------------------------------------------------------

describe('loading', () => {
  it('starts as a brand-new pet: one greeting, seeded tasks and one parent', () => {
    const { result } = setup();
    expect(result.current.isLoaded).toBe(true);
    expect(result.current.messages).toEqual([{ role: 'pet', text: GREETING }]);
    expect(result.current.parentTasks.length).toBeGreaterThan(0);
    expect(result.current.contacts).toHaveLength(1);
    expect(result.current.pet).toMatchObject({ name: 'Lumo', mood: 'happy' });
    expect(result.current.cooldowns).toEqual({ feed: false, play: false, sleep: false });
    expect(saved()).toMatchObject({ version: 1 });
  });

  it('remembers the pet after a refresh (unmount + mount again)', () => {
    const first = setup();
    act(() => first.result.current.actions.feed());
    const friendship = first.result.current.pet.friendship;
    first.unmount();

    const second = setup();
    expect(second.result.current.pet.friendship).toBe(friendship);
  });

  it('starts fresh if the saved data is broken', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json');
    const { result } = setup();
    expect(result.current.isLoaded).toBe(true);
    expect(result.current.messages).toEqual([{ role: 'pet', text: GREETING }]);
  });
});

// --- care buttons ---------------------------------------------------------------

describe('Feed / Play / Nap', () => {
  it('Feed gives friendship (not glow), rests for a few seconds, then works again', async () => {
    const { result } = setup();
    const { glow, friendship } = result.current.pet;

    act(() => result.current.actions.feed());
    expect(result.current.pet.friendship).toBe(friendship + CARE_REWARD);
    expect(result.current.pet.glow).toBe(glow);
    expect(result.current.cooldowns.feed).toBe(true);
    expect(result.current.pet.mood).toBe('excited');

    act(() => result.current.actions.feed()); // resting: ignored
    expect(result.current.pet.friendship).toBe(friendship + CARE_REWARD);

    await advance(T.cooldownMs);
    expect(result.current.cooldowns.feed).toBe(false);
    act(() => result.current.actions.feed());
    expect(result.current.pet.friendship).toBe(friendship + 2 * CARE_REWARD);
  });

  it('reports a care press briefly (for the "+3 ♥" pop), not after a refresh', async () => {
    const { result, unmount } = setup();
    act(() => result.current.actions.play());
    expect(result.current.lastCare).toMatchObject({ action: 'play', amount: CARE_REWARD });
    await advance(2000);
    expect(result.current.lastCare).toBeNull();
    unmount();
    expect(setup().result.current.lastCare).toBeNull();
  });

  it('Nap makes the pet sleepy for a while, then it wakes up', async () => {
    const { result } = setup();
    act(() => result.current.actions.sleep());
    expect(result.current.pet.mood).toBe('sleepy');
    expect(result.current.cooldowns.sleep).toBe(true);
    await advance(T.napMs + 1000);
    expect(result.current.pet.mood).not.toBe('sleepy');
  });

  it('friendship drifts down over time but never below the floor; Glow never drifts', async () => {
    const { result } = setup();
    const { glow, friendship } = result.current.pet;
    await advance(T.driftEveryMs * 3);
    expect(result.current.pet.friendship).toBe(friendship - 3);
    expect(result.current.pet.glow).toBe(glow);
    await advance(T.driftEveryMs * 200);
    expect(result.current.pet.friendship).toBe(STAT_FLOOR);
    expect(result.current.pet.glow).toBe(glow);
    expect(result.current.glow).toBe(glow);
    expect(result.current.pet.mood).not.toBe('happy'); // hungry / sleepy / sad by now
  });
});

// --- activities -------------------------------------------------------------------

describe('activities', () => {
  it('a ticked task waits for the parent; once approved it gives glow once and is recorded for today', () => {
    const { result } = setup();
    const task = result.current.parentTasks[0];
    const { glow } = result.current.pet;
    act(() => result.current.actions.completeActivity(task.id));
    expect(result.current.pendingToday).toEqual([{ id: task.id, at: expect.any(Number) }]);
    expect(result.current.pet.glow).toBe(glow); // not yet
    expect(result.current.lastReward).toBeNull();
    act(() => result.current.actions.approveTask(task.id));
    expect(result.current.pendingToday).toEqual([]);
    expect(result.current.pet.glow).toBe(Math.min(100, glow + task.reward));
    expect(result.current.doneToday[0]).toMatchObject({ id: task.id, title: task.title });
    expect(result.current.lastReward).toMatchObject({ amount: task.reward, bar: 'glow' });
    act(() => result.current.actions.completeActivity(task.id)); // same task again: no extra glow
    expect(result.current.doneToday).toHaveLength(1);
  });

  it('"Not done": no Glow, and the kind note stays (even after a while) until the child ticks a task again', async () => {
    const { result } = setup();
    const task = result.current.parentTasks[0];
    const { glow } = result.current.pet;
    act(() => result.current.actions.completeActivity(task.id));
    act(() => result.current.actions.rejectTask(task.id));
    expect(result.current.lastRejected).toMatchObject({ id: task.id, title: task.title });
    expect(result.current.pendingToday).toEqual([]);
    expect(result.current.pet.glow).toBe(glow);
    await advance(60_000); // e.g. the child was on the Pet tab
    expect(result.current.lastRejected).toMatchObject({ id: task.id });
    act(() => result.current.actions.completeActivity(task.id)); // tries again
    expect(result.current.lastRejected).toBeNull();
  });

  it('tick → Not done → tick → Approve gives exactly one reward', () => {
    const { result } = setup();
    const task = result.current.parentTasks[0];
    const { glow } = result.current.pet;
    act(() => result.current.actions.completeActivity(task.id));
    act(() => result.current.actions.rejectTask(task.id));
    act(() => result.current.actions.completeActivity(task.id));
    act(() => result.current.actions.approveTask(task.id));
    act(() => result.current.actions.approveTask(task.id));
    act(() => result.current.actions.completeActivity(task.id));
    expect(result.current.pet.glow).toBe(glow + task.reward);
    expect(result.current.doneToday.filter((d) => d.id === task.id)).toHaveLength(1);
    expect(result.current.pendingToday).toEqual([]);
  });

  it('reports a reward briefly (for the celebration), not after a refresh', async () => {
    const { result, unmount } = setup();
    const task = result.current.parentTasks[0];
    act(() => result.current.actions.completeActivity(task.id));
    act(() => result.current.actions.approveTask(task.id));
    expect(result.current.lastReward).toMatchObject({ amount: task.reward, bar: 'glow' });
    await advance(3000);
    expect(result.current.lastReward).toBeNull();
    unmount();
    expect(setup().result.current.lastReward).toBeNull();
  });

  it('care presses never set lastReward (no confetti for Feed / Play / Nap)', () => {
    const { result } = setup();
    act(() => result.current.actions.feed());
    expect(result.current.lastCare).not.toBeNull();
    expect(result.current.lastReward).toBeNull();
  });

  it('"Give me an idea" suggests a task and says it in the chat', () => {
    const { result } = setup();
    act(() => result.current.actions.requestActivity());
    expect(result.current.suggestedActivity).not.toBeNull();
    expect(result.current.messages.at(-1).text).toContain(result.current.suggestedActivity.title);
  });
});

// --- parent actions + sync + reset -----------------------------------------------

describe('parent actions, tab sync and reset', () => {
  it('adds / removes a parent task and sets the one connected parent', () => {
    const { result } = setup();
    const before = result.current.parentTasks.length;
    act(() => result.current.actions.addParentTask('  Feed the cat  '));
    const added = result.current.parentTasks.at(-1);
    expect(added).toMatchObject({ title: 'Feed the cat', stat: 'glow', source: 'parent' });
    act(() => result.current.actions.removeParentTask(added.id));
    expect(result.current.parentTasks).toHaveLength(before);

    act(() => result.current.actions.addContact({ name: 'Dad', emoji: '👨', phone: '+1 (604) 555-0102' }));
    expect(result.current.contacts).toEqual([expect.objectContaining({ name: 'Dad', phone: '+16045550102' })]);
  });

  it('picks up changes saved by another tab (e.g. the parent page)', () => {
    const { result } = setup();
    const other = { ...saved(), glow: 33, parentTasks: [...saved().parentTasks, { id: 'parent-x', title: 'Water plants', emoji: '⭐' }] };
    act(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(other));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(result.current.pet.glow).toBe(33);
    expect(result.current.parentTasks.at(-1).title).toBe('Water plants');
  });

  it('reset gives a fresh pet but keeps the parent tasks and contact', () => {
    const { result } = setup();
    act(() => result.current.actions.addParentTask('Feed the cat'));
    act(() => result.current.actions.addContact({ name: 'Dad', phone: '+16045550102' }));
    act(() => result.current.actions.feed());
    act(() => result.current.actions.reset());
    expect(result.current.messages).toEqual([{ role: 'pet', text: GREETING }]);
    expect(result.current.cooldowns.feed).toBe(false);
    expect(result.current.parentTasks.at(-1).title).toBe('Feed the cat');
    expect(result.current.contacts[0].name).toBe('Dad');
  });
});

// --- chat (sendMessage) -------------------------------------------------------------

describe('sendMessage', () => {
  it('ignores empty or blank text', async () => {
    const { result } = setup();
    const before = result.current.messages.length;
    await send(result, '');
    await send(result, '   ');
    await send(result, undefined);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(before);
  });

  it('adds the child message, shows thinking + talking, then the reply and its mood', async () => {
    const { result } = setup();
    const before = result.current.messages.length;
    const pending = deferred();
    fetchMock.mockReturnValueOnce(pending.promise);

    let sending;
    act(() => {
      sending = result.current.actions.sendMessage('  Hi Lumo  ');
    });
    expect(result.current.isThinking).toBe(true);
    expect(result.current.pet.mood).toBe('talking');
    expect(result.current.messages.at(-1)).toEqual({ role: 'user', text: 'Hi Lumo' });

    await act(async () => {
      pending.resolve({ ok: true, json: () => Promise.resolve(aiReply({ emotion: 'sad' })) });
      await sending;
    });
    expect(result.current.isThinking).toBe(false);
    expect(result.current.pet.mood).toBe('sad');
    expect(result.current.messages).toHaveLength(before + 2);
    expect(result.current.messages.at(-1)).toEqual({ role: 'pet', text: 'Hello friend!' });
    await advance(T.chatMoodMs + 1000);
    expect(result.current.pet.mood).not.toBe('sad'); // the chat mood fades
  });

  it('sends the contract request (and never the parent\'s phone number)', async () => {
    const { result } = setup();
    await send(result, 'hello');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/chat');
    const body = JSON.parse(init.body);
    expect(Object.keys(body).sort()).toEqual(['contactNames', 'messages', 'parentTasks', 'pet']);
    expect(body.messages.at(-1)).toEqual({ role: 'user', text: 'hello' });
    expect(body.contactNames).toEqual([result.current.contacts[0].name]);
    const phoneDigits = result.current.contacts[0].phone.replace(/\D/g, '');
    expect(init.body.replace(/\D/g, ' ')).not.toContain(phoneDigits);
    expect(init.body).not.toContain('phone');
  });

  it('ignores messages sent while the pet is thinking', async () => {
    const { result } = setup();
    const pending = deferred();
    fetchMock.mockReturnValueOnce(pending.promise);
    let first;
    act(() => {
      first = result.current.actions.sendMessage('one');
    });
    await act(async () => {
      await result.current.actions.sendMessage('two');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.messages.some((m) => m.text === 'two')).toBe(false);
    await act(async () => {
      pending.resolve({ ok: true, json: () => Promise.resolve(aiReply()) });
      await first;
    });
  });

  it('keeps at most 30 messages, newest last (and saves them)', async () => {
    const { result } = setup();
    for (let i = 0; i < 20; i++) await send(result, `message ${i}`);
    expect(result.current.messages).toHaveLength(30);
    expect(result.current.messages.at(-2)).toEqual({ role: 'user', text: 'message 19' });
    expect(saved().messages).toHaveLength(30);
  });

  it('uses the fallback when fetch fails (no internet)', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { result } = setup();
    await send(result, 'I feel sad');
    expect(result.current.isThinking).toBe(false);
    expect(result.current.messages.at(-1).text).toContain(result.current.contacts[0].name);
    expect(result.current.suggestCall).toBe(true);
    expect(result.current.pet.mood).toBe('sad');
  });

  it('uses the fallback when the server returns an error or junk', async () => {
    const { result } = setup();
    fetchMock.mockReturnValueOnce(Promise.resolve({ ok: false, json: () => Promise.resolve({}) }));
    await send(result, 'Tell me a joke');
    expect(result.current.messages.at(-1).role).toBe('pet');
    fetchMock.mockReturnValueOnce(Promise.resolve({ ok: true, json: () => Promise.reject(new SyntaxError('bad json')) }));
    await send(result, 'hello');
    expect(result.current.messages.at(-1).role).toBe('pet');
    expect(result.current.isThinking).toBe(false);
  });

  it('uses the fallback when the server takes longer than 12 s', async () => {
    fetchMock.mockImplementationOnce(
      (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const { result } = setup();
    let sending;
    act(() => {
      sending = result.current.actions.sendMessage('Tell me a joke');
    });
    await advance(11_999);
    expect(result.current.isThinking).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await sending;
    });
    expect(result.current.isThinking).toBe(false);
    expect(result.current.messages.at(-1).role).toBe('pet');
  });

  it("never stays on 'talking' or an invalid mood after a reply", async () => {
    const { result } = setup();
    fetchMock.mockReturnValueOnce(ok(aiReply({ emotion: 'talking' })));
    await send(result, 'hi');
    expect(result.current.pet.mood).toBe('happy');
    fetchMock.mockReturnValueOnce(ok(aiReply({ emotion: 'not-a-mood' })));
    await send(result, 'hi');
    expect(result.current.pet.mood).toBe('happy');
  });

  it('sets suggestedActivity from a real activityId only', async () => {
    const { result } = setup();
    const task = result.current.parentTasks[1];
    fetchMock.mockReturnValueOnce(ok(aiReply({ activityId: task.id })));
    await send(result, 'what can I do?');
    expect(result.current.suggestedActivity.id).toBe(task.id);
    fetchMock.mockReturnValueOnce(ok(aiReply({ activityId: 'made-up' })));
    await send(result, 'anything else?');
    expect(result.current.suggestedActivity.id).toBe(task.id); // unchanged
  });

  it('suggestCall turns on, then clears by itself after 30 s', async () => {
    fetchMock.mockReturnValueOnce(ok(aiReply({ suggestCall: true })));
    const { result } = setup();
    await send(result, 'I feel scared');
    expect(result.current.suggestCall).toBe(true);
    await advance(29_999);
    expect(result.current.suggestCall).toBe(true);
    await advance(1);
    expect(result.current.suggestCall).toBe(false);
  });

  it('leaves no timers running after the screen is gone', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const pending = deferred();
    fetchMock.mockReturnValueOnce(pending.promise);
    const { result, unmount } = setup();
    let sending;
    act(() => {
      sending = result.current.actions.sendMessage('hi');
    });
    unmount();
    await act(async () => {
      pending.resolve({ ok: true, json: () => Promise.resolve(aiReply({ suggestCall: true })) });
      await sending;
    });
    // jsdom queues a 0 ms timer for every localStorage write (to tell other windows):
    // flush those, then nothing of ours may be left (no 1 s clock, no 30 s call timer).
    await advance(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(errors).not.toHaveBeenCalled();
  });
});

// --- the parent's daily summary ----------------------------------------------------------

describe('daily summary (dayLog)', () => {
  it('records the reply labels after a chat, never the words', async () => {
    fetchMock.mockImplementation(() => ok(aiReply({ emotion: 'sad', topic: 'feelings', concern: 'upset' })));
    const { result } = setup();
    await send(result, 'I feel sad because my friend moved away');

    const raw = window.localStorage.getItem(DAY_LOG_KEY);
    const log = JSON.parse(raw);
    expect(log.topics).toEqual(['feelings']);
    expect(log.moods).toEqual({ sad: 1 });
    expect(log.alerts).toEqual([{ category: 'upset', at: expect.any(Number) }]);
    expect(raw).not.toMatch(/friend|moved|Hello/);
  });

  it('records labels from the offline fallback too', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));
    const { result } = setup();
    await send(result, 'tell me a joke');
    expect(JSON.parse(window.localStorage.getItem(DAY_LOG_KEY)).topics).toEqual(['jokes']);
  });
});

// --- Glow: the currency ------------------------------------------------------------------

describe('Glow (currency)', () => {
  // Start from a saved pet with these values (as if it had been used today already).
  const seed = (overrides) => window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...createPet(Date.now()), ...overrides }));
  const sendResult = async (result, text) => {
    let r;
    await act(async () => {
      r = await result.current.actions.sendMessage(text);
    });
    return r;
  };

  it('exposes glow, free chats and free rounds; free chats count down', async () => {
    const { result } = setup();
    expect(result.current.glow).toBe(GLOW.start);
    expect(result.current.freeChatsLeftToday).toBe(GLOW.freeChatsPerDay);
    expect(result.current.gameRoundsLeftToday).toBe(GLOW.freeGameRoundsPerDay);
    expect(await sendResult(result, 'hello')).toEqual({ sent: true });
    expect(result.current.freeChatsLeftToday).toBe(GLOW.freeChatsPerDay - 1);
    expect(result.current.glow).toBe(GLOW.start); // free chats cost no Glow
  });

  it('after the free chats, a message costs GLOW.chatCost', async () => {
    seed({ chatsUsed: GLOW.freeChatsPerDay, glow: 5 });
    const { result } = setup();
    expect(result.current.freeChatsLeftToday).toBe(0);
    await sendResult(result, 'hello');
    expect(result.current.glow).toBe(5 - GLOW.chatCost);
  });

  it('out of Glow: the message is NOT sent (not added, no request) and says why', async () => {
    seed({ chatsUsed: GLOW.freeChatsPerDay, glow: 0 });
    const { result } = setup();
    const before = result.current.messages.length;
    expect(await sendResult(result, 'tell me a joke')).toEqual({ sent: false, reason: 'no-glow' });
    expect(result.current.messages).toHaveLength(before);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a worried message is ALWAYS sent and free, even at 0 Glow', async () => {
    seed({ chatsUsed: GLOW.freeChatsPerDay, glow: 0 });
    fetchMock.mockReturnValueOnce(ok(aiReply({ suggestCall: true })));
    const { result } = setup();
    expect(await sendResult(result, 'I feel sad and scared')).toEqual({ sent: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.glow).toBe(0);
    expect(result.current.suggestCall).toBe(true);
  });

  it('a worried message never uses a free chat', async () => {
    const { result } = setup();
    await sendResult(result, 'my dad hits me');
    expect(result.current.freeChatsLeftToday).toBe(GLOW.freeChatsPerDay);
  });

  it('a reply with suggestCall refunds the chat (the AI spotted a worry the keywords missed)', async () => {
    seed({ chatsUsed: GLOW.freeChatsPerDay, glow: 4 });
    fetchMock.mockReturnValueOnce(ok(aiReply({ suggestCall: true })));
    const { result } = setup();
    await sendResult(result, 'nobody wants to sit next to me');
    expect(result.current.glow).toBe(4); // paid 1, then refunded
  });

  it('... and gives back a free chat the same way', async () => {
    seed({ chatsUsed: 5 });
    fetchMock.mockReturnValueOnce(ok(aiReply({ suggestCall: true })));
    const { result } = setup();
    await sendResult(result, 'nobody wants to sit next to me');
    expect(result.current.freeChatsLeftToday).toBe(GLOW.freeChatsPerDay - 5);
  });

  it('spendGlow returns true when spent, false when not enough or invalid', () => {
    seed({ glow: 6 });
    const { result } = setup();
    let r;
    act(() => {
      r = result.current.spendGlow(5, 'game');
    });
    expect(r).toBe(true);
    expect(result.current.glow).toBe(1);
    act(() => {
      r = result.current.spendGlow(5, 'game');
    });
    expect(r).toBe(false);
    act(() => {
      r = result.current.spendGlow(1, 'candy');
    });
    expect(r).toBe(false);
    expect(result.current.glow).toBe(1);
  });

  it('startGameRound: free rounds first, then Glow, then false', () => {
    seed({ glow: GLOW.gameRoundCost });
    const { result } = setup();
    const start = () => {
      let r;
      act(() => {
        r = result.current.actions.startGameRound();
        result.current.actions.completeActivity('catch-the-glow');
      });
      return r;
    };
    for (let i = 0; i < GLOW.freeGameRoundsPerDay; i++) expect(start()).toBe(true);
    expect(result.current.gameRoundsLeftToday).toBe(0);
    expect(result.current.glow).toBe(GLOW.gameRoundCost);
    expect(start()).toBe(true); // a paid round
    expect(result.current.glow).toBe(0);
    expect(start()).toBe(false);
  });

  it('another tab saving mid-round (e.g. /parent) doesn\'t cancel the paid round\'s reward', () => {
    const { result } = setup();
    act(() => {
      result.current.actions.startGameRound();
    });
    const friendship = result.current.pet.friendship;
    act(() => {
      // the other tab's copy never has an open round (rounds belong to the tab playing them)
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved(), roundOpen: false }));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    act(() => {
      result.current.actions.completeActivity('catch-the-glow');
    });
    expect(result.current.pet.friendship).toBeGreaterThan(friendship);
  });

  it('a new day brings the free chats and rounds back (Glow is kept)', async () => {
    seed({ chatsUsed: GLOW.freeChatsPerDay, gameRoundsUsed: 3, glow: 12 });
    const { result } = setup();
    expect(result.current.freeChatsLeftToday).toBe(0);
    vi.setSystemTime(new Date(2026, 10, 29, 8, 0, 0));
    await advance(1000);
    expect(result.current.freeChatsLeftToday).toBe(GLOW.freeChatsPerDay);
    expect(result.current.gameRoundsLeftToday).toBe(GLOW.freeGameRoundsPerDay);
    expect(result.current.glow).toBe(12);
  });
});

// @vitest-environment jsdom
// Hook tests for usePet().actions.sendMessage (lib/usePet.js).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import usePet from '@/lib/usePet';

// A fetch response the hook understands.
const ok = (data) => Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
const aiReply = (extra = {}) => ({ reply: 'Hello friend!', emotion: 'excited', activityId: null, suggestCall: false, ...extra });

/** A fetch call we can finish later. */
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
  fetchMock = vi.fn(() => ok(aiReply()));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const setup = () => renderHook(() => usePet());
const send = async (result, text) => {
  await act(async () => {
    await result.current.actions.sendMessage(text);
  });
};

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
      pending.resolve({ ok: true, json: () => Promise.resolve(aiReply()) });
      await sending;
    });
    expect(result.current.isThinking).toBe(false);
    expect(result.current.pet.mood).toBe('excited');
    expect(result.current.messages).toHaveLength(before + 2);
    expect(result.current.messages.at(-1)).toEqual({ role: 'pet', text: 'Hello friend!' });
  });

  it('sends the contract request (and never a phone number)', async () => {
    const { result } = setup();
    await send(result, 'hello');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/chat');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(Object.keys(body).sort()).toEqual(['contactNames', 'messages', 'parentTasks', 'pet']);
    expect(body.messages.at(-1)).toEqual({ role: 'user', text: 'hello' });
    expect(body.contactNames).toEqual([result.current.contacts[0].name]);
    expect(init.body).not.toMatch(/\d{7,}/);
  });

  it('ignores messages sent while Lumo is thinking', async () => {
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

  it('keeps at most 30 messages, newest last', async () => {
    const { result } = setup();
    for (let i = 0; i < 20; i++) await send(result, `message ${i}`);
    expect(result.current.messages).toHaveLength(30);
    expect(result.current.messages.at(-2)).toEqual({ role: 'user', text: 'message 19' });
    expect(result.current.messages.at(-1).role).toBe('pet');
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
    expect(result.current.messages.at(-1).text.length).toBeGreaterThan(0);

    fetchMock.mockReturnValueOnce(Promise.resolve({ ok: true, json: () => Promise.reject(new SyntaxError('bad json')) }));
    await send(result, 'hello');
    expect(result.current.messages.at(-1).role).toBe('pet');
    expect(result.current.isThinking).toBe(false);
  });

  it('uses the fallback when the server takes longer than 12 s', async () => {
    // A fetch that only ends when it's aborted.
    fetchMock.mockImplementationOnce(
      (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const { result } = setup();
    let sending;
    act(() => {
      sending = result.current.actions.sendMessage("I'm bored");
    });
    expect(result.current.isThinking).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(11_999);
    });
    expect(result.current.isThinking).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await sending;
    });
    expect(result.current.isThinking).toBe(false);
    expect(result.current.messages.at(-1).text).toContain('clouds'); // the "bored" fallback
    expect(result.current.suggestedActivity.id).toBe('cloud-float');
  });

  it("keeps a valid mood and never stays on 'talking'", async () => {
    const { result } = setup();
    fetchMock.mockReturnValueOnce(ok(aiReply({ emotion: 'talking' })));
    await send(result, 'hi');
    expect(result.current.pet.mood).toBe('happy');

    fetchMock.mockReturnValueOnce(ok(aiReply({ emotion: 'not-a-mood' })));
    await send(result, 'hi');
    expect(result.current.pet.mood).toBe('happy');

    fetchMock.mockReturnValueOnce(ok(aiReply({ emotion: 'sleepy' })));
    await send(result, 'hi');
    expect(result.current.pet.mood).toBe('sleepy');
  });

  it('sets suggestedActivity from a real activityId only', async () => {
    const { result } = setup();
    fetchMock.mockReturnValueOnce(ok(aiReply({ activityId: 'parent-3' })));
    await send(result, 'what can I do?');
    expect(result.current.suggestedActivity.id).toBe('parent-3');

    fetchMock.mockReturnValueOnce(ok(aiReply({ activityId: 'made-up' })));
    await send(result, 'anything else?');
    expect(result.current.suggestedActivity.id).toBe('parent-3'); // unchanged
  });

  it('suggestCall turns on, then clears by itself after 30 s', async () => {
    fetchMock.mockReturnValueOnce(ok(aiReply({ suggestCall: true })));
    const { result } = setup();
    expect(result.current.suggestCall).toBe(false);
    await send(result, 'I feel scared');
    expect(result.current.suggestCall).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(29_999);
    });
    expect(result.current.suggestCall).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.suggestCall).toBe(false);
  });

  it('does not update state after the screen is gone', async () => {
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
    expect(vi.getTimerCount()).toBe(0); // no leftover 30 s timer
    expect(errors).not.toHaveBeenCalled();
  });
});

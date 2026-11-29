// @vitest-environment jsdom
// Tests for lib/useSpeech.js and the Chat tab's "Hold to talk", using a FAKE
// speech engine (real speech recognition needs Chrome + a microphone).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import useSpeech from '@/lib/useSpeech';
import ChatTab from '@/components/tabs/ChatTab';

// --- a fake window.SpeechRecognition ---------------------------------------------

let engines = []; // every recognition the code created

class FakeRecognition {
  constructor() {
    this.started = false;
    this.stopped = false;
    this.aborted = false;
    engines.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
    queueMicrotask(() => this.onend?.());
  }
  abort() {
    this.aborted = true;
    queueMicrotask(() => {
      this.onerror?.({ error: 'aborted' });
      this.onend?.();
    });
  }
  // test helpers
  hear(...parts) {
    this.onresult?.({ results: parts.map((t) => [{ transcript: t }]) });
  }
  fail(error) {
    this.onerror?.({ error });
    this.onend?.();
  }
}

const engine = () => engines.at(-1);
const flush = () => act(async () => {}); // let queued microtasks run

beforeEach(() => {
  engines = [];
  window.SpeechRecognition = undefined;
  window.webkitSpeechRecognition = FakeRecognition; // like Chrome
});

afterEach(() => {
  cleanup(); // remove anything rendered (no Vitest globals, so it isn't automatic)
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
  vi.useRealTimers();
});

// --- the hook ---------------------------------------------------------------------

describe('useSpeech', () => {
  it('not supported (e.g. Firefox): friendly error, no crash', () => {
    delete window.webkitSpeechRecognition;
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    expect(result.current.error).toBe('unsupported');
    expect(result.current.listening).toBe(false);
    act(() => result.current.stop()); // safe to call anyway
    act(() => result.current.cancel());
    expect(onFinal).not.toHaveBeenCalled();
  });

  it('start: listens in en-US with live (interim) results while held', () => {
    const { result } = renderHook(() => useSpeech({ onFinal: vi.fn() }));
    act(() => result.current.start());
    expect(result.current.listening).toBe(true);
    expect(engine()).toMatchObject({ started: true, lang: 'en-US', interimResults: true, continuous: true });
  });

  it('shows the words as they are heard, then sends them on release', async () => {
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().hear('I like'));
    expect(result.current.interim).toBe('I like');
    act(() => engine().hear('I like', ' cats'));
    expect(result.current.interim).toBe('I like cats');
    expect(onFinal).not.toHaveBeenCalled(); // not sent until release

    act(() => result.current.stop());
    await flush();
    expect(onFinal).toHaveBeenCalledWith('I like cats');
    expect(result.current.listening).toBe(false);
    expect(result.current.interim).toBe('');
  });

  it('nothing heard → "nothing" error, nothing sent', async () => {
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => result.current.stop());
    await flush();
    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current.error).toBe('nothing');

    act(() => result.current.start());
    act(() => engine().fail('no-speech'));
    expect(result.current.error).toBe('nothing');
  });

  it.each([
    ['not-allowed', 'denied'],
    ['service-not-allowed', 'denied'],
    ['audio-capture', 'no-mic'],
    ['network', 'failed'],
  ])('browser error %s → %s, nothing sent', (browserError, expected) => {
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().fail(browserError));
    expect(result.current.error).toBe(expected);
    expect(result.current.listening).toBe(false);
    expect(onFinal).not.toHaveBeenCalled();
  });

  it('cancel (hold interrupted): mic stops and nothing is sent, even if words were heard', async () => {
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().hear('half a sentence'));
    act(() => result.current.cancel());
    await flush();
    expect(engine().aborted).toBe(true);
    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current.listening).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('unmount while listening (left the tab): mic stops, nothing sent', async () => {
    const onFinal = vi.fn();
    const { result, unmount } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().hear('hello'));
    unmount();
    await flush();
    expect(engine().aborted).toBe(true);
    expect(onFinal).not.toHaveBeenCalled();
  });

  it('if the browser stops listening by itself, what was heard is still sent', () => {
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().hear('hi Lumo'));
    act(() => engine().onend());
    expect(onFinal).toHaveBeenCalledWith('hi Lumo');
  });

  it('a second start while listening is ignored', () => {
    const { result } = renderHook(() => useSpeech({ onFinal: vi.fn() }));
    act(() => result.current.start());
    act(() => result.current.start());
    expect(engines).toHaveLength(1);
  });

  it('start throwing (e.g. already in use) → "failed", no crash', () => {
    window.webkitSpeechRecognition = class extends FakeRecognition {
      start() {
        throw new Error('InvalidStateError');
      }
    };
    const { result } = renderHook(() => useSpeech({ onFinal: vi.fn() }));
    act(() => result.current.start());
    expect(result.current.error).toBe('failed');
    expect(result.current.listening).toBe(false);
  });

  it('never logs what the child said', async () => {
    const logs = ['log', 'info', 'warn', 'error', 'debug'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const { result } = renderHook(() => useSpeech({ onFinal: vi.fn() }));
    act(() => result.current.start());
    act(() => engine().hear('my secret word is banana'));
    act(() => result.current.stop());
    await flush();
    for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toContain('banana');
  });
});

// --- the Chat tab -------------------------------------------------------------------

describe('Chat tab: Hold to talk', () => {
  beforeEach(() => {
    // jsdom doesn't have these browser features.
    window.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    window.matchMedia = () => ({ matches: false });
    Element.prototype.scrollTo = function scrollTo() {};
  });

  const setup = () => {
    const actions = { sendMessage: vi.fn() };
    const view = render(<ChatTab messages={[{ role: 'pet', text: 'Hi!' }]} isThinking={false} actions={actions} />);
    const talk = screen.getByRole('button', { name: /hold to talk|listening/i });
    const hold = () => fireEvent.keyDown(talk, { key: ' ' });
    const release = () => fireEvent.keyUp(talk, { key: ' ' });
    return { actions, talk, hold, release, ...view };
  };

  it('hold → listening + live preview bubble; release → sends the words', async () => {
    const { actions, hold, release, container } = setup();
    hold();
    expect(screen.getAllByText('Listening...').length).toBeGreaterThan(0);

    act(() => engine().hear('I love dinosaurs'));
    const preview = screen.getByText('I love dinosaurs');
    expect(preview.className).toMatch(/previewBubble/);
    expect(actions.sendMessage).not.toHaveBeenCalled();

    release();
    await flush();
    expect(actions.sendMessage).toHaveBeenCalledWith('I love dinosaurs');
    expect(container.textContent).not.toContain('Listening...');
  });

  it('nothing heard → "I didn\'t catch that, try again!", which goes away by itself', async () => {
    vi.useFakeTimers();
    const { actions, hold, release } = setup();
    hold();
    release();
    await flush();
    expect(screen.getAllByText("I didn't catch that, try again!").length).toBeGreaterThan(0);
    expect(actions.sendMessage).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3500);
    });
    expect(screen.queryAllByText("I didn't catch that, try again!")).toHaveLength(0);
  });

  it('not supported: friendly message, and the chips still work', () => {
    delete window.webkitSpeechRecognition;
    const { actions, hold } = setup();
    hold();
    expect(screen.getAllByText(/Talking doesn't work in this browser/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Tell me a joke' }));
    expect(actions.sendMessage).toHaveBeenCalledWith('Tell me a joke');
  });

  it('mic permission denied: friendly message, nothing sent', () => {
    const { actions, hold } = setup();
    hold();
    act(() => engine().fail('not-allowed'));
    expect(screen.getAllByText(/allow the microphone/).length).toBeGreaterThan(0);
    expect(actions.sendMessage).not.toHaveBeenCalled();
  });

  it('focus lost mid-hold → mic stops, nothing sent', async () => {
    const { actions, talk, hold } = setup();
    hold();
    act(() => engine().hear('half'));
    fireEvent.blur(talk);
    await flush();
    expect(engine().aborted).toBe(true);
    expect(actions.sendMessage).not.toHaveBeenCalled();
  });

  it('leaving the Chat tab mid-hold → mic stops, nothing sent', async () => {
    const { actions, hold, unmount } = setup();
    hold();
    act(() => engine().hear('half'));
    unmount();
    await flush();
    expect(engine().aborted).toBe(true);
    expect(actions.sendMessage).not.toHaveBeenCalled();
  });

  it("can't start talking while Lumo is thinking", () => {
    const actions = { sendMessage: vi.fn() };
    render(<ChatTab messages={[]} isThinking actions={actions} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /hold to talk/i }), { key: ' ' });
    expect(engines).toHaveLength(0);
  });
});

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


describe('useSpeech: robustness', () => {
  it('joins results with spaces even if the browser does not add them', () => {
    const { result } = renderHook(() => useSpeech({ onFinal: vi.fn() }));
    act(() => result.current.start());
    act(() => engine().hear('I like', 'cats', '  a lot '));
    expect(result.current.interim).toBe('I like cats a lot');
  });

  it('a final result arriving after release (before end) is still sent', async () => {
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().hear('tell me'));
    engine().stop = function stop() {
      this.stopped = true; // real Chrome: final result first, then end
    };
    act(() => result.current.stop());
    act(() => engine().hear('tell me', 'a joke'));
    act(() => engine().onend());
    expect(onFinal).toHaveBeenCalledWith('tell me a joke');
  });

  it('if the browser never ends after release, a safety timer sends what was heard', async () => {
    vi.useFakeTimers();
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    act(() => engine().hear('hello'));
    engine().stop = function stop() {}; // never fires onend
    act(() => result.current.stop());
    expect(result.current.listening).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(onFinal).toHaveBeenCalledWith('hello');
    expect(result.current.listening).toBe(false);
    expect(engine().aborted).toBe(true);
  });

  it('…and shows "failed" if nothing was heard', async () => {
    vi.useFakeTimers();
    const onFinal = vi.fn();
    const { result } = renderHook(() => useSpeech({ onFinal }));
    act(() => result.current.start());
    engine().stop = function stop() {};
    act(() => result.current.stop());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current.error).toBe('failed');
    expect(result.current.listening).toBe(false);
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
    // jsdom has no PointerEvent: a minimal one (a MouseEvent with a pointerId).
    window.PointerEvent ??= class PointerEvent extends MouseEvent {
      constructor(type, init = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    };
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }); // so we can "hold" for a while
  });

  const wait = (ms) => act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

  const setup = (props = {}) => {
    const actions = { sendMessage: vi.fn() };
    const view = render(<ChatTab messages={[{ role: 'pet', text: 'Hi!' }]} isThinking={false} actions={actions} {...props} />);
    const talk = screen.getByRole('button', { name: 'Hold to talk' });
    const hold = () => fireEvent.keyDown(talk, { key: ' ' });
    const release = () => fireEvent.keyUp(talk, { key: ' ' });
    return { actions, talk, hold, release, ...view };
  };

  it('hold → listening + live preview bubble; release → sends the words', async () => {
    const { actions, talk, hold, release, container } = setup();
    hold();
    expect(talk.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByText('Listening...').length).toBeGreaterThan(0);

    act(() => engine().hear('I love dinosaurs'));
    const preview = screen.getByText('I love dinosaurs');
    expect(preview.className).toMatch(/previewBubble/);
    expect(actions.sendMessage).not.toHaveBeenCalled();

    await wait(1500);
    release();
    await wait(0);
    expect(actions.sendMessage).toHaveBeenCalledWith('I love dinosaurs');
    expect(container.textContent).not.toContain('Listening...');
  });

  it('works with a finger/mouse too (pointer down → up)', async () => {
    const { actions, talk } = setup();
    fireEvent.pointerDown(talk, { pointerId: 7, button: 0 });
    act(() => engine().hear('hello Lumo'));
    await wait(1200);
    fireEvent.pointerUp(talk, { pointerId: 7, button: 0 });
    fireEvent.lostPointerCapture(talk, { pointerId: 7 }); // browsers send this right after pointerup
    await wait(0);
    expect(actions.sendMessage).toHaveBeenCalledTimes(1);
    expect(actions.sendMessage).toHaveBeenCalledWith('hello Lumo');
  });

  it('a cancelled touch (pointercancel) stops the mic and sends nothing', async () => {
    const { actions, talk } = setup();
    fireEvent.pointerDown(talk, { pointerId: 3, button: 0 });
    act(() => engine().hear('half'));
    await wait(1200);
    fireEvent.pointerCancel(talk, { pointerId: 3 });
    await wait(0);
    expect(engine().aborted).toBe(true);
    expect(actions.sendMessage).not.toHaveBeenCalled();
  });

  it('a quick tap teaches "keep holding" and sends nothing', async () => {
    const { actions, hold, release } = setup();
    hold();
    act(() => engine().hear('he'));
    await wait(200);
    release();
    await wait(0);
    expect(actions.sendMessage).not.toHaveBeenCalled();
    expect(engine().aborted).toBe(true);
    expect(screen.getAllByText(/Keep holding the button while you talk/).length).toBeGreaterThan(0);
    await wait(3000);
    expect(screen.queryAllByText(/Keep holding the button/)).toHaveLength(0);
  });

  it('nothing heard → "I didn\'t catch that, try again!", which goes away by itself', async () => {
    const { actions, hold, release } = setup();
    hold();
    await wait(1500);
    release();
    await wait(0);
    expect(screen.getAllByText("I didn't catch that, try again!").length).toBeGreaterThan(0);
    expect(actions.sendMessage).not.toHaveBeenCalled();
    await wait(3000);
    expect(screen.queryAllByText("I didn't catch that, try again!")).toHaveLength(0);
  });

  it('the note is its own row, not on top of the messages', async () => {
    const { hold, release, container } = setup();
    hold();
    await wait(1500);
    release();
    await wait(0);
    const note = [...container.querySelectorAll('p')].find((p) => /catch that/.test(p.textContent));
    expect(note).toBeTruthy();
    expect(note.closest('[class*="messagesWrap"]')).toBeNull();
  });

  it('holding again before the last hold has finished is ignored (no dead hold)', async () => {
    const { actions, talk, hold, release } = setup();
    hold();
    act(() => engine().hear('first'));
    await wait(1200);
    engine().stop = function stop() {
      this.stopped = true; // Chrome hasn't sent "end" yet
    };
    release();
    hold(); // child presses again straight away
    expect(engines).toHaveLength(1); // no second session started
    act(() => engine().onend());
    expect(actions.sendMessage).toHaveBeenCalledWith('first');
    release();
    expect(talk.getAttribute('aria-pressed')).toBe('false');
  });

  it('if the browser stops by itself mid-hold, the words are sent and the button stops looking pressed', async () => {
    const { actions, talk, hold, release } = setup();
    hold();
    act(() => engine().hear('I like trains'));
    act(() => engine().onend()); // e.g. Chrome's own time limit
    expect(actions.sendMessage).toHaveBeenCalledWith('I like trains');
    expect(talk.getAttribute('aria-pressed')).toBe('false');
    await wait(1200);
    release(); // releasing later is harmless
    expect(actions.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('not supported: friendly note that stays until the next press, and the chips still work', async () => {
    delete window.webkitSpeechRecognition;
    const { actions, hold } = setup();
    hold();
    expect(screen.getAllByText(/Talking doesn't work in this browser/).length).toBeGreaterThan(0);
    await wait(20000);
    expect(screen.getAllByText(/Talking doesn't work in this browser/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Tell me a joke' }));
    expect(actions.sendMessage).toHaveBeenCalledWith('Tell me a joke');
  });

  it('mic permission denied: friendly note, nothing sent', () => {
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
    await wait(1200);
    fireEvent.blur(talk);
    await wait(0);
    expect(engine().aborted).toBe(true);
    expect(actions.sendMessage).not.toHaveBeenCalled();
  });

  it('leaving the Chat tab mid-hold → mic stops, nothing sent', async () => {
    const { actions, hold, unmount } = setup();
    hold();
    act(() => engine().hear('half'));
    unmount();
    await wait(0);
    expect(engine().aborted).toBe(true);
    expect(actions.sendMessage).not.toHaveBeenCalled();
  });

  it("can't start talking while Lumo is thinking", () => {
    const { hold } = setup({ isThinking: true });
    hold();
    expect(engines).toHaveLength(0);
  });
});

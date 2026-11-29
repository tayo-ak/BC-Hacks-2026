'use client';

import { useEffect, useRef, useState } from 'react';
import useSpeech from '@/lib/useSpeech';
import styles from './tabs.module.css';

function MicIcon() {
  return (
    <svg className={styles.talkIcon} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
    </svg>
  );
}

// Short label on the chip (fits one line), full sentence sent to Lumo.
const STARTERS = [
  { label: '😂 Joke', text: 'Tell me a joke' },
  { label: '🥱 Bored', text: "I'm bored" },
  { label: '👋 Hi!', text: 'Hi! How are you?' }, // starts with the label so it matches what was tapped
];
const STICK_PX = 40; // "at the bottom" if within this many px of it

// Friendly messages when talking doesn't work (the chips always do).
const SPEECH_MESSAGES = {
  nothing: "I didn't catch that, try again!",
  unsupported: "Talking doesn't work in this browser. Try the buttons! 👆",
  denied: "I can't hear you. Ask a grown-up to allow the microphone. 🎤",
  'no-mic': 'No microphone found. Try the buttons! 👆',
  failed: "Talking isn't working right now. Try the buttons! 👆",
};
const MESSAGE_MS = 3500; // how long a speech message stays on screen

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * Kids talk by holding the on-screen "Hold to talk" button: hold = listen,
 * release = send what was heard (speech-to-text via lib/useSpeech.js).
 * onTalkStart / onTalkEnd(reason): optional extra callbacks when the hold
 * starts/ends; reason is 'release' (sent) or 'cancel' (interrupted, nothing sent).
 * listening: optional, forces the "Listening..." state from outside.
 */
export default function ChatTab({
  messages = [],
  isThinking = false,
  actions,
  listening = false,
  onTalkStart,
  onTalkEnd,
}) {
  const [holding, setHolding] = useState(false); // talk button is held down (for display)
  const holdingRef = useRef(false); // same, but always current (pointerup + lostpointercapture both fire)
  const pointerRef = useRef(null); // the finger/mouse that started the hold
  const onTalkEndRef = useRef(onTalkEnd);

  // Speech-to-text: whatever is heard is sent like a typed message.
  const speech = useSpeech({ onFinal: (text) => actions?.sendMessage(text) });
  const isListening = listening || speech.listening;
  const speechMessage = speech.error ? SPEECH_MESSAGES[speech.error] : null;

  // Speech messages disappear by themselves.
  useEffect(() => {
    if (!speech.error) return undefined;
    const timer = setTimeout(speech.clearError, MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [speech.error, speech.clearError]);

  useEffect(() => {
    onTalkEndRef.current = onTalkEnd;
  }, [onTalkEnd]);

  // Leaving the Chat tab (or the screen unmounting) mid-hold still ends the hold,
  // so the microphone never stays on.
  useEffect(
    () => () => {
      // (useSpeech also stops the microphone itself when the tab unmounts.)
      if (holdingRef.current) onTalkEndRef.current?.('cancel');
    },
    [],
  );

  const startTalk = () => {
    if (holdingRef.current || isThinking) return;
    holdingRef.current = true;
    setHolding(true);
    speech.start();
    onTalkStart?.();
  };
  // reason 'release': the child let go → send what was heard.
  // reason 'cancel': the hold was interrupted (focus lost, touch cancelled) → send nothing.
  const endTalk = (reason = 'release') => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    pointerRef.current = null;
    setHolding(false);
    if (reason === 'cancel') speech.cancel();
    else speech.stop();
    onTalkEnd?.(reason);
  };
  // Pointer events only count for the pointer that started the hold.
  const endTalkFor = (e, reason) => {
    if (pointerRef.current === null || e.pointerId === pointerRef.current) endTalk(reason);
  };

  const scrollRef = useRef(null); // the scrolling box
  const listRef = useRef(null); // the messages inside it
  const atBottom = useRef(true); // is the child reading the newest message?
  const firstScroll = useRef(true);

  // Show the newest message. If it's taller than the chat area, show its START
  // (so kids read a long reply from the beginning), otherwise go to the bottom.
  const showNewest = (behavior) => {
    const box = scrollRef.current;
    const last = listRef.current?.lastElementChild;
    if (!box) return;
    const top =
      last && last.offsetHeight > box.clientHeight ? last.offsetTop - 8 : box.scrollHeight;
    box.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : behavior });
  };

  // New message or typing dots appear/disappear → show the newest one.
  useEffect(() => {
    showNewest(firstScroll.current ? 'instant' : 'smooth');
    firstScroll.current = false;
  }, [messages.length, isThinking]);

  // Content changes size (e.g. the pixel font finishes loading, phone rotates):
  // keep the newest message in view, but only if the child hasn't scrolled up to read.
  useEffect(() => {
    const box = scrollRef.current;
    const list = listRef.current;
    if (!box || !list) return;

    const onScroll = () => {
      atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < STICK_PX;
    };
    box.addEventListener('scroll', onScroll, { passive: true });

    const observer = new ResizeObserver(() => {
      if (atBottom.current) showNewest('instant');
    });
    observer.observe(list);

    return () => {
      box.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  // Screen readers: announce only the newest pet reply (not the whole list).
  const lastPetText = [...messages].reverse().find((m) => m.role === 'pet')?.text ?? '';

  return (
    <div className={styles.chatTab}>
      <div className={styles.messagesWrap}>
        <div className={styles.messages} ref={scrollRef}>
          <ol className={styles.messageList} ref={listRef}>
            {messages.map((m, i) => (
              <li
                key={i}
                className={`${styles.bubble} ${m.role === 'pet' ? styles.petBubble : styles.kidBubble}`}
              >
                {m.text}
              </li>
            ))}

            {/* Live preview of the words being heard (not sent until release) */}
            {speech.listening && speech.interim && (
              <li className={`${styles.bubble} ${styles.kidBubble} ${styles.previewBubble}`} aria-hidden="true">
                {speech.interim}
              </li>
            )}

            {isThinking && (
              <li className={`${styles.bubble} ${styles.petBubble} ${styles.typing}`}>
                <span className={styles.srOnly}>Lumo is typing</span>
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.dot} aria-hidden="true" />
                <span className={styles.dot} aria-hidden="true" />
              </li>
            )}
          </ol>
        </div>

        {isListening && (
          <div className={styles.listening} aria-hidden="true">
            <span className={styles.listeningDot} />
            Listening...
          </div>
        )}

        {speechMessage && !isListening && (
          <div className={styles.speechMessage} aria-hidden="true">
            {speechMessage}
          </div>
        )}
      </div>

      {/* Always on the page so screen readers notice when the text changes */}
      <div className={styles.srOnly} role="status" aria-live="polite">
        {isListening ? 'Listening' : speechMessage || lastPetText}
      </div>

      <div className={styles.chips}>
        {STARTERS.map(({ label, text }) => (
          <button
            key={text}
            type="button"
            className={styles.chip}
            aria-label={text}
            title={text}
            // aria-disabled (not disabled) so keyboard focus isn't dropped while Lumo thinks
            aria-disabled={isThinking}
            onClick={() => {
              if (!isThinking) actions?.sendMessage(text);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.talkRow}>
        <button
          type="button"
          className={`${styles.talk} ${holding || isListening ? styles.talkActive : ''}`}
          aria-pressed={holding || isListening}
          aria-disabled={isThinking}
          onPointerDown={(e) => {
            if (e.button !== 0 || holdingRef.current) return; // left click / one finger only
            pointerRef.current = e.pointerId;
            e.currentTarget.setPointerCapture?.(e.pointerId); // keep the hold if the finger slides a bit
            startTalk();
          }}
          onPointerUp={(e) => endTalkFor(e, 'release')}
          onPointerCancel={(e) => endTalkFor(e, 'cancel')}
          // Normally pointerup comes first; losing capture on its own means the hold was interrupted.
          onLostPointerCapture={(e) => endTalkFor(e, 'cancel')}
          onBlur={() => endTalk('cancel')}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              startTalk();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') endTalk('release');
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <MicIcon />
          {isListening ? 'Listening...' : 'Hold to talk'}
        </button>
      </div>
    </div>
  );
}

'use client';

// The chat history: bubbles, the live preview while talking, typing dots, and the
// "Listening..." badge. Keeps the newest message in view.

import { useEffect, useRef } from 'react';
import { PET_NAME } from '@/lib/contract';
import styles from '../ChatTab.module.css';

const STICK_PX = 40; // "at the bottom" if within this many px of it

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {{ role: 'user' | 'pet', text: string }[]} messages
 * @param {boolean} isThinking  show typing dots
 * @param {string} preview      live words while the child is talking ('' = none)
 * @param {boolean} listening   show the "Listening..." badge
 */
export default function MessageList({ messages, isThinking, preview = '', listening = false }) {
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
    const top = last && last.offsetHeight > box.clientHeight ? last.offsetTop - 8 : box.scrollHeight;
    box.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : behavior });
  };

  // New message or typing dots appear/disappear → show the newest one.
  useEffect(() => {
    showNewest(firstScroll.current ? 'instant' : 'smooth');
    firstScroll.current = false;
  }, [messages.length, isThinking]);

  // Content changes size (e.g. the pixel font finishes loading, phone rotates, preview grows):
  // keep the newest message in view, but only if the child hasn't scrolled up to read.
  useEffect(() => {
    const box = scrollRef.current;
    const list = listRef.current;
    if (!box || !list) return undefined;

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

  return (
    <div className={styles.messagesWrap}>
      <div className={styles.messages} ref={scrollRef}>
        <ol className={styles.messageList} ref={listRef}>
          {messages.map((m, i) => (
            <li key={i} className={`${styles.bubble} ${m.role === 'pet' ? styles.petBubble : styles.kidBubble}`}>
              {m.text}
            </li>
          ))}

          {/* Live preview of the words being heard (not sent until release) */}
          {preview && (
            <li className={`${styles.bubble} ${styles.kidBubble} ${styles.previewBubble}`} aria-hidden="true">
              {preview}
            </li>
          )}

          {isThinking && (
            <li className={`${styles.bubble} ${styles.petBubble} ${styles.typing}`}>
              <span className={styles.srOnly}>{PET_NAME} is typing</span>
              <span className={styles.dot} aria-hidden="true" />
              <span className={styles.dot} aria-hidden="true" />
              <span className={styles.dot} aria-hidden="true" />
            </li>
          )}
        </ol>
      </div>

      {listening && (
        <div className={styles.listening} aria-hidden="true">
          <span className={styles.listeningDot} />
          Listening...
        </div>
      )}
    </div>
  );
}

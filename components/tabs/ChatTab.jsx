'use client';

import { useEffect, useRef } from 'react';
import styles from './tabs.module.css';

const STARTERS = ['Tell me a joke', "I'm bored", 'How are you?'];

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * listening: true while the child is holding B to talk (wired up in the next step).
 */
export default function ChatTab({ messages = [], isThinking = false, actions, listening = false }) {
  const scrollRef = useRef(null); // the scrolling box
  const listRef = useRef(null); // the messages inside it

  // Keep the newest message in view. Runs whenever the list changes size:
  // new message, typing dots appearing, or the pixel font finishing loading.
  useEffect(() => {
    const box = scrollRef.current;
    const list = listRef.current;
    if (!box || !list) return;
    // First jump is instant; later ones glide.
    const toBottom = (behavior) => box.scrollTo({ top: box.scrollHeight, behavior });
    toBottom('instant');
    const observer = new ResizeObserver(() => toBottom('smooth'));
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={styles.chatTab}>
      <div className={styles.messagesWrap}>
        <div className={styles.messages} ref={scrollRef}>
          <ol className={styles.messageList} ref={listRef} aria-live="polite">
            {messages.map((m, i) => (
              <li
                key={i}
                className={`${styles.bubble} ${m.role === 'pet' ? styles.petBubble : styles.kidBubble}`}
              >
                {m.text}
              </li>
            ))}

            {isThinking && (
              <li
                className={`${styles.bubble} ${styles.petBubble} ${styles.typing}`}
                aria-label="Lumo is typing"
              >
                <span />
                <span />
                <span />
              </li>
            )}
          </ol>
        </div>

        {listening && (
          <div className={styles.listening} role="status">
            <span className={styles.listeningDot} aria-hidden="true" />
            Listening...
          </div>
        )}
      </div>

      <div className={styles.chips}>
        {STARTERS.map((text) => (
          <button
            key={text}
            type="button"
            className={styles.chip}
            onClick={() => actions?.sendMessage(text)}
            disabled={isThinking}
          >
            {text}
          </button>
        ))}
      </div>

      <p className={styles.hint}>
        Hold <span className={styles.hintKey}>B</span> to talk
      </p>
    </div>
  );
}

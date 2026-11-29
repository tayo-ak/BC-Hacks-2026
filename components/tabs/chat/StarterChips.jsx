'use client';

// Three tap-able starters under the chat. Each shows a short label but sends a full sentence.

import styles from '../ChatTab.module.css';

// Short label on the chip (fits one line), full sentence sent to the pet.
export const STARTERS = [
  { label: '😂 Joke', text: 'Tell me a joke' },
  { label: '🥱 Bored', text: "I'm bored" },
  { label: '👋 Hi!', text: 'Hi! How are you?' }, // starts with the label so it matches what was tapped
];

/**
 * @param {boolean} disabled  greyed out (e.g. while the pet is thinking)
 * @param {(text: string) => void} onSend
 */
export default function StarterChips({ disabled, onSend }) {
  return (
    <div className={styles.chips}>
      {STARTERS.map(({ label, text }) => (
        <button
          key={text}
          type="button"
          className={styles.chip}
          aria-label={text}
          title={text}
          // aria-disabled (not disabled) so keyboard focus isn't dropped while the pet thinks
          aria-disabled={disabled}
          onClick={() => {
            if (!disabled) onSend(text);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

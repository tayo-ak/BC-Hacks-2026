'use client';

// The on-screen "Hold to talk" button. All the hold logic lives in useHoldToTalk;
// this only draws it.

import { MicIcon } from '@/components/icons';
import styles from '../ChatTab.module.css';

/**
 * @param {boolean} listening   the mic is on (button looks pressed)
 * @param {boolean} disabled    can't talk right now (e.g. the pet is thinking)
 * @param {object} buttonProps  event handlers from useHoldToTalk
 */
export default function TalkButton({ listening, disabled, buttonProps }) {
  return (
    <div className={styles.talkRow}>
      <button
        type="button"
        className={`${styles.talk} ${listening ? styles.talkActive : ''}`}
        aria-label="Hold to talk"
        aria-pressed={listening}
        aria-disabled={disabled}
        {...buttonProps}
      >
        <MicIcon className={styles.talkIcon} />
        {listening ? 'Listening...' : 'Hold to talk'}
      </button>
    </div>
  );
}

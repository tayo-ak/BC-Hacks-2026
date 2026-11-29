'use client';

// The gentle "out of Glow" message, with a button to the Tasks tab (where Glow is earned).
// Used by the Chat and Games tabs. Only spans + a button, so it can sit inside a <p>.

import { OUT_OF_GLOW_TEXT } from '@/lib/contract';
import { recordCall } from '@/lib/dayLog';
import styles from './OutOfGlow.module.css';

/**
 * @param {(tab: string) => void} onTabChange  switches the device screen to a tab
 * @param {boolean} compact  text and button side by side, smaller (for tight spaces like the Games tab)
 * @param {{ name: string, phone: string }} [callContact]  shows a Call link too (Chat tab): calling
 *        a grown-up is ALWAYS free, so a worried child is never stuck behind "out of Glow"
 */
export default function OutOfGlow({ onTabChange, compact = false, callContact = null }) {
  // "We're out of Glow!" + the rest. On a very small screen the compact version shows only
  // the first part (the button says what to do). Screen readers get the whole sentence
  // from the live region (real text, so it's announced).
  const cut = Math.max(0, OUT_OF_GLOW_TEXT.indexOf('!') + 1);
  return (
    <span className={`${styles.outOfGlow} ${compact ? styles.compact : ''}`}>
      <span className={styles.srOnly} role="status">
        {OUT_OF_GLOW_TEXT}
      </span>
      <span className={styles.text} aria-hidden="true">
        ✨ {OUT_OF_GLOW_TEXT.slice(0, cut)}
        <span className={styles.more}>{OUT_OF_GLOW_TEXT.slice(cut)}</span>
      </span>
      {(onTabChange || callContact) && (
        <span className={styles.buttons}>
          {onTabChange && (
            <button type="button" className={styles.toTasks} onClick={() => onTabChange('tasks')}>
              Go to Tasks
            </button>
          )}
          {callContact && (
            <a className={styles.call} href={`tel:${callContact.phone}`} aria-label={`Call ${callContact.name}`} onClick={() => recordCall()}>
              📞 Call
            </a>
          )}
        </span>
      )}
    </span>
  );
}

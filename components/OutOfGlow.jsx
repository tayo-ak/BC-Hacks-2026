'use client';

// The gentle "out of Glow" message, with a button to the Tasks tab (where Glow is earned).
// Used by the Chat and Games tabs. Only spans + a button, so it can sit inside a <p>.

import { OUT_OF_GLOW_TEXT } from '@/lib/contract';
import styles from './OutOfGlow.module.css';

/**
 * @param {(tab: string) => void} onTabChange  switches the device screen to a tab
 * @param {boolean} compact  text and button side by side, smaller (for tight spaces like the Games tab)
 */
export default function OutOfGlow({ onTabChange, compact = false }) {
  // "We're out of Glow!" + the rest. On a very small screen the compact version shows only
  // the first part (the button says what to do); screen readers always get the whole text.
  const cut = OUT_OF_GLOW_TEXT.indexOf('!') + 1;
  return (
    <span className={`${styles.outOfGlow} ${compact ? styles.compact : ''}`} role="status" aria-label={OUT_OF_GLOW_TEXT}>
      <span className={styles.text} aria-hidden="true">
        ✨ {OUT_OF_GLOW_TEXT.slice(0, cut)}
        <span className={styles.more}>{OUT_OF_GLOW_TEXT.slice(cut)}</span>
      </span>
      {onTabChange && (
        <button type="button" className={styles.toTasks} onClick={() => onTabChange('tasks')}>
          Go to Tasks
        </button>
      )}
    </span>
  );
}

'use client';

// A short celebration when the child earns a reward: a confetti burst (CSS only)
// and a "+10 GLOW" / "+10 FRIEND" toast. Rendered once in Screen.jsx, over every tab.
//
// No timers or state here: usePet() only reports lastReward for ~2.5 s after it
// happens (and never after a refresh), so this simply shows whatever it's given.
// key={lastReward.at} restarts the CSS animation for each new reward.

import styles from './RewardBurst.module.css';

const PIECES = Array.from({ length: 12 }, (_, i) => i);
const LABEL = { glow: 'GLOW', friendship: 'FRIEND' };

export default function RewardBurst({ lastReward }) {
  const label = lastReward ? LABEL[lastReward.bar] : null;
  const text = label ? `+${lastReward.amount} ${label}` : '';

  return (
    <>
      {/* Always on the page so screen readers notice when the text changes */}
      <div className={styles.srOnly} role="status" aria-live="polite">
        {text}
      </div>

      {text && (
        <div key={lastReward.at} className={`${styles.burst} ${styles[lastReward.bar]}`} aria-hidden="true">
          <div className={styles.confetti}>
            {PIECES.map((i) => (
              <span key={i} className={styles.piece} />
            ))}
          </div>
          <div className={styles.toast}>{text}</div>
        </div>
      )}
    </>
  );
}

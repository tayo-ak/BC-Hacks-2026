'use client';

import { useEffect, useRef } from 'react';
import styles from './Device.module.css';

export const HOLD_MS = 700;

/**
 * Long-press support: calls onHold after HOLD_MS. If the hold fired,
 * the click that follows the release is swallowed so tap and hold don't both run.
 * onHoldChange(true/false) reports when a hold starts and ends (for on-screen feedback).
 */
function useHold(onHold, onHoldChange) {
  const timer = useRef(null);
  const held = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    if (!onHold) return;
    held.current = false;
    clearTimeout(timer.current);
    onHoldChange?.(true);
    timer.current = setTimeout(() => {
      held.current = true;
      onHoldChange?.(false);
      onHold();
    }, HOLD_MS);
  };

  const cancel = () => {
    clearTimeout(timer.current);
    onHoldChange?.(false);
  };

  // Returns true if this click should be ignored because it ended a hold.
  const consumeClick = () => {
    if (!held.current) return false;
    held.current = false;
    return true;
  };

  return { start, cancel, consumeClick };
}

/**
 * The handheld casing. Whatever you put inside <Device>…</Device>
 * shows up on the screen (pet, chat, activities later).
 *
 * onA / onB / onC: tap handlers.
 * onBHold: called when B is held for HOLD_MS.
 * onBHoldChange(isHolding): called when a B hold starts/stops, so the screen can show progress.
 */
export default function Device({ children, onA, onB, onC, onBHold, onBHoldChange }) {
  const bHold = useHold(onBHold, onBHoldChange);

  return (
    <div className={styles.casing}>
      <div className={styles.logo} aria-hidden="true">
        LUMO
      </div>

      <div className={styles.screen}>{children}</div>

      <div className={styles.buttons}>
        <button type="button" className={`${styles.button} ${styles.a}`} onClick={onA}>
          A
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.b}`}
          onClick={() => {
            if (!bHold.consumeClick()) onB?.();
          }}
          onPointerDown={bHold.start}
          onPointerUp={bHold.cancel}
          onPointerLeave={bHold.cancel}
          onPointerCancel={bHold.cancel}
          onContextMenu={(e) => e.preventDefault()}
        >
          B
        </button>
        <button type="button" className={`${styles.button} ${styles.c}`} onClick={onC}>
          C
        </button>
      </div>

      <div className={styles.speaker} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

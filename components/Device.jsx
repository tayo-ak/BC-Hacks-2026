'use client';

import styles from './Device.module.css';

/**
 * The handheld casing. Whatever you put inside <Device>…</Device>
 * shows up on the screen (pet, chat, activities later).
 */
export default function Device({ children, onA, onB, onC }) {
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
        <button type="button" className={`${styles.button} ${styles.b}`} onClick={onB}>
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

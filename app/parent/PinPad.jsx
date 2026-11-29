'use client';

// A big-button PIN pad: 4 dots, digits 1–9 and 0, delete. Submits on the 4th digit.
// Keyboard typing works too. A rejected PIN shakes gently (no shake with reduced motion).
//
// onComplete(pin) -> Promise<boolean>: true = accepted, false = shake and start again.

import { useEffect, useRef, useState } from 'react';
import { PIN_LENGTH } from '@/lib/parentPin';
import styles from './parent.module.css';

// Bottom row: (gap) 0 ⌫
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'del'];

export default function PinPad({ title, subtitle, message = '', onComplete, disabled = false, shakeOnOpen = false, children }) {
  const [digits, setDigits] = useState('');
  const [shakes, setShakes] = useState(shakeOnOpen ? 1 : 0); // a new key replays the shake animation
  const busy = useRef(false);

  const press = async (key) => {
    if (busy.current || disabled) return; // e.g. while the "Forgot PIN?" box is open
    if (key === 'del') {
      setDigits((d) => d.slice(0, -1));
      return;
    }
    if (!/^\d$/.test(key) || digits.length >= PIN_LENGTH) return;
    const next = digits + key;
    setDigits(next);
    if (next.length < PIN_LENGTH) return;

    busy.current = true;
    const ok = await onComplete(next);
    busy.current = false;
    if (!ok) {
      setShakes((n) => n + 1);
      setDigits('');
    }
  };

  // Typing on a keyboard (laptop demo). Only adds a listener; no state is set here.
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) pressRef.current(e.key);
      else if (e.key === 'Backspace') pressRef.current('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <section className={styles.pinScreen} aria-labelledby="pin-title">
      <header className={styles.pinHeader}>
        <h1 id="pin-title">{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </header>

      <div key={shakes} className={`${styles.dots} ${shakes > 0 ? styles.shake : ''}`} aria-label={`${digits.length} of ${PIN_LENGTH} digits entered`} role="img">
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span key={i} className={`${styles.dot} ${i < digits.length ? styles.dotFull : ''}`} />
        ))}
      </div>

      <p className={styles.pinMessage} role="status" aria-live="polite">
        {message}
      </p>

      <div className={styles.keypad}>
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            className={`${styles.key} ${key === 'del' ? styles.keyDel : ''} ${key === '0' ? styles.keyZero : ''}`}
            onClick={() => press(key)}
            disabled={disabled}
            aria-label={key === 'del' ? 'Delete' : key}
          >
            {key === 'del' ? '⌫' : key}
          </button>
        ))}
      </div>

      {children}

      <p className={styles.smallPrint}>Demo PIN, saved on this device only.</p>
    </section>
  );
}

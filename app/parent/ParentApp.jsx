'use client';

// /parent: PIN first, then the dashboard (see "Parent page" in lib/contract.js).
//   no PIN saved -> choose one (type it twice)
//   PIN saved    -> PIN pad (unlocked only until the page is refreshed or locked)
// Runs in the same browser as the kid device; both stay in sync automatically.

import { useState } from 'react';
import usePet from '@/lib/usePet';
import { clearToday, useDayLog } from '@/lib/dayLog';
import { checkPin, forgetPin, setPin, useHasPin } from '@/lib/parentPin';
import PinPad from './PinPad';
import Dashboard from './Dashboard';
import styles from './parent.module.css';

function PinSetup({ onDone }) {
  const [first, setFirst] = useState(null);
  const [message, setMessage] = useState('');
  const [misses, setMisses] = useState(0); // a fresh pad after a mismatch opens with a shake

  const handle = async (pin) => {
    if (first === null) {
      setFirst(pin);
      setMessage('');
      return true;
    }
    setFirst(null);
    setMisses((n) => n + 1);
    if (pin !== first) {
      setMessage("Those didn't match. Let's try again.");
      return false;
    }
    if (await setPin(pin)) {
      onDone();
      return true;
    }
    setMessage("Couldn't save a PIN in this browser (private mode?). Try a normal window.");
    return false;
  };

  return (
    <PinPad
      key={first === null ? `choose-${misses}` : 'confirm'}
      shakeOnOpen={first === null && misses > 0}
      title={first === null ? 'Choose a 4-digit PIN' : 'Type it again'}
      subtitle={first === null ? 'This keeps the grown-up page just for grown-ups.' : 'Just to be sure.'}
      message={message}
      onComplete={handle}
    />
  );
}

function PinLock({ onUnlock, onForgot }) {
  const [wrong, setWrong] = useState(0);
  const [confirming, setConfirming] = useState(false);

  const handle = async (pin) => {
    if (await checkPin(pin)) {
      onUnlock();
      return true;
    }
    setWrong((n) => n + 1);
    return false;
  };

  // The text changes on every wrong try, so screen readers announce each one.
  const message = wrong === 0 ? '' : wrong === 1 ? 'Try again' : `Try again (${wrong} tries)`;

  return (
    <PinPad title="Enter your PIN" subtitle="Grown-ups only" message={message} onComplete={handle} disabled={confirming}>
      {confirming ? (
        <div className={styles.forgotBox} role="group" aria-label="Reset the grown-up page">
          <p>This deletes your PIN, your tasks and today&apos;s summary. Lumo&apos;s progress and the Call button stay.</p>
          <div className={styles.row}>
            <button type="button" className={styles.dangerButton} onClick={onForgot}>
              Yes, reset
            </button>
            <button type="button" className={styles.plainButton} onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={styles.linkButton} onClick={() => setConfirming(true)}>
          Forgot PIN?
        </button>
      )}
    </PinPad>
  );
}

export default function ParentApp() {
  const pinSaved = useHasPin(); // null while loading
  const petState = usePet();
  const log = useDayLog(); // null while loading
  const [unlocked, setUnlocked] = useState(false);

  if (pinSaved === null || !petState.isLoaded || !log) {
    return (
      <p className={styles.loading} role="status">
        Loading…
      </p>
    );
  }

  if (!pinSaved) return <PinSetup onDone={() => setUnlocked(true)} />;

  if (!unlocked) {
    const forgot = () => {
      for (const task of petState.parentTasks) petState.actions.removeParentTask(task.id);
      clearToday();
      forgetPin();
      setUnlocked(false);
    };
    return <PinLock onUnlock={() => setUnlocked(true)} onForgot={forgot} />;
  }

  return <Dashboard petState={petState} log={log} onLock={() => setUnlocked(false)} />;
}

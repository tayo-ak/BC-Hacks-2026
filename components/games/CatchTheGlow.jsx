'use client';

// Catch the Glow: whack-a-mole with lights (ages 6–10, no punishment).
// A light pops up in one of 9 squares; tap it before it fades for +1. Rounds last
// 30 s and the lights get a little faster. Missed lights and wrong taps cost nothing.
//
// Props:
//   onFinish(score)  called ONCE when a round ends (GamesTab gives the Friendship reward)
//   best             best score so far (shown; "New best!" when beaten)
//   canPlay          false = Start / Play again are disabled (no free round and not enough Glow)
//   note             short line under the button (e.g. "2 free rounds left today"); text or a small element
//   onStart          optional: called on Start / Play again to pay for the round; return false = don't start
//   onBack           optional: show a "← Games" button that calls it
//   random           optional, for tests (defaults to Math.random)

import { useEffect, useRef, useState } from 'react';
import styles from './CatchTheGlow.module.css';

export const ROUND_MS = 30_000;
export const CELLS = 9;
const START_LIGHT_MS = 1100; // how long a light stays at the start of a round…
const END_LIGHT_MS = 650; // …and at the end ("slightly faster")
const GAP_AFTER_MISS_MS = 250;
const GAP_AFTER_HIT_MS = 150;
const TICK_MS = 250;

// The clock, read only from timer callbacks and taps (never while rendering).
const clock = () => Date.now();

/** How long a light stays on, after `elapsedMs` of the round: 1100 ms → 650 ms. */
export function lightMs(elapsedMs) {
  const t = Math.min(1, Math.max(0, elapsedMs / ROUND_MS));
  return Math.round(START_LIGHT_MS - (START_LIGHT_MS - END_LIGHT_MS) * t);
}

/** A random square 0–8, never the same as `prev` (so the light always visibly moves). */
export function nextCell(prev, random = Math.random) {
  const choices = prev === null || prev === undefined ? CELLS : CELLS - 1;
  let cell = Math.min(choices - 1, Math.floor(random() * choices));
  if (choices === CELLS - 1 && cell >= prev) cell += 1;
  return cell;
}

export default function CatchTheGlow({ onFinish, best = 0, canPlay = true, note = '', onBack, onStart, random = Math.random }) {
  const [phase, setPhase] = useState('ready'); // 'ready' | 'playing' | 'done'
  const [score, setScore] = useState(0);
  const [lit, setLit] = useState(null); // index of the lit square, or null
  const [timeLeft, setTimeLeft] = useState(ROUND_MS / 1000);
  const [newBest, setNewBest] = useState(false);

  // Always-current values for timer callbacks.
  const playing = useRef(false);
  const startAt = useRef(0);
  const scoreRef = useRef(0);
  const litRef = useRef(null);
  const lightTimer = useRef(null);
  const tickTimer = useRef(null);
  const props = useRef({ onFinish, best, random });
  const boardRef = useRef(null);
  const againRef = useRef(null);

  useEffect(() => {
    props.current = { onFinish, best, random };
  }, [onFinish, best, random]);

  const clearTimers = () => {
    clearTimeout(lightTimer.current);
    clearInterval(tickTimer.current);
  };

  // Keyboard users: when the screen changes, move focus to where they'll act next
  // (the board when a round starts, "Play again" when it ends). Nothing on first load.
  useEffect(() => {
    if (phase === 'playing') boardRef.current?.querySelector('button')?.focus();
    if (phase === 'done') againRef.current?.focus();
  }, [phase]);

  // Leaving the tab mid-round: just stop (no reward, no timers left).
  useEffect(
    () => () => {
      playing.current = false;
      clearTimeout(lightTimer.current);
      clearInterval(tickTimer.current);
    },
    [],
  );

  const showLight = (prev) => {
    if (!playing.current) return;
    const cell = nextCell(prev, props.current.random);
    litRef.current = cell;
    setLit(cell);
    // Missed it? It fades, and the next one comes. No points lost.
    lightTimer.current = setTimeout(() => {
      litRef.current = null;
      setLit(null);
      lightTimer.current = setTimeout(() => showLight(cell), GAP_AFTER_MISS_MS);
    }, lightMs(clock() - startAt.current));
  };

  const finish = () => {
    playing.current = false;
    clearTimers();
    litRef.current = null;
    setLit(null);
    setTimeLeft(0);
    setPhase('done');
    const final = scoreRef.current;
    setNewBest(final > props.current.best);
    props.current.onFinish?.(final);
  };

  const start = () => {
    if (!canPlay || playing.current) return;
    if (onStart && onStart() === false) return; // couldn't pay for the round
    clearTimers();
    playing.current = true;
    startAt.current = clock();
    scoreRef.current = 0;
    setScore(0);
    setNewBest(false);
    setTimeLeft(ROUND_MS / 1000);
    setPhase('playing');
    showLight(null);
    tickTimer.current = setInterval(() => {
      const elapsed = clock() - startAt.current;
      if (elapsed >= ROUND_MS) finish();
      else setTimeLeft(Math.ceil((ROUND_MS - elapsed) / 1000));
    }, TICK_MS);
  };

  const tap = (cell) => {
    if (!playing.current || cell !== litRef.current) return; // empty square: nothing happens
    clearTimeout(lightTimer.current);
    scoreRef.current += 1;
    setScore(scoreRef.current);
    litRef.current = null;
    setLit(null);
    lightTimer.current = setTimeout(() => showLight(cell), GAP_AFTER_HIT_MS);
  };

  // Start / Play again and "← Games" side by side (fits small phones), the note below.
  // On the result screen, a "Play again" that can't be used (out of Glow) is hidden, so
  // "← Games" and the note (how to earn more Glow) fit on a small phone.
  const buttons = (label, ref) => {
    const hideStart = !canPlay && label === 'Play again' && Boolean(onBack);
    return (
      <>
        <div className={styles.actions}>
          {!hideStart && (
            <button ref={ref} type="button" className={styles.start} aria-disabled={!canPlay} onClick={start}>
              {label}
            </button>
          )}
          {onBack && (
            <button ref={hideStart ? ref : undefined} type="button" className={styles.back} onClick={onBack}>
              ← Games
            </button>
          )}
        </div>
        {note && <p className={styles.note}>{note}</p>}
      </>
    );
  };

  if (phase === 'playing') {
    return (
      <div className={styles.game}>
        <div className={styles.header}>
          <span>CATCH THE GLOW</span>
          <span aria-live="polite">SCORE {score}</span>
        </div>
        <div className={styles.gridWrap}>
          {/* data-no-swipe: for the planned swipe-between-tabs (#38), so taps here never switch tabs */}
          <div ref={boardRef} className={styles.grid} data-no-swipe="" role="group" aria-label="Catch the Glow board">
            {Array.from({ length: CELLS }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`${styles.cell} ${lit === i ? styles.lit : ''}`}
                aria-label={lit === i ? 'Light! Tap it' : 'Empty square'}
                onClick={() => tap(i)}
              >
                <span className={styles.dot} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
        <div className={styles.footer}>
          <span>TAP THE LIGHT!</span>
          <span>{timeLeft}s</span>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      // Text at the top, buttons at the bottom: the middle stays free for the "+10 FRIEND" celebration.
      <div className={`${styles.game} ${styles.result}`}>
        <div className={styles.group}>
          <p className={styles.title}>TIME&apos;S UP!</p>
          <p className={styles.big}>You caught {score} {score === 1 ? 'light' : 'lights'}!</p>
          {newBest ? <p className={styles.best}>NEW BEST! ✨</p> : <p className={styles.small}>Best: {best}</p>}
        </div>
        <div className={styles.group}>{buttons('Play again', againRef)}</div>
      </div>
    );
  }

  return (
    <div className={`${styles.game} ${styles.panel}`}>
      <p className={styles.title}>✨ CATCH THE GLOW</p>
      <p className={styles.small}>Tap the light before it fades!</p>
      <p className={styles.small}>Best: {best}</p>
      {buttons('Start')}
    </div>
  );
}

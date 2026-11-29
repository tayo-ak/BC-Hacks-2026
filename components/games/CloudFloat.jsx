'use client';

// Cloud Float: tap to make Lumo float up through the gaps between the clouds and
// catch the stars. Touching a cloud wall ends the round ("BONK!"); the top and bottom
// edges just bounce Lumo back. A round lasts at most 30 s. Either way the stars
// caught count, and the round gives its Friendship reward (Lumo itself never dies).
//
// Same props as CatchTheGlow, so the Games tab can show either:
//   onFinish(score)  called ONCE when a round ends (score = stars caught)
//   best             best score so far
//   canPlay          false = Start / Play again are disabled (no rounds left today)
//   note             short line under the button (e.g. "2 rounds left today")
//   onBack           optional: show a "← Games" button that calls it
//   random           optional, for tests (defaults to Math.random)

import { useEffect, useRef, useState } from 'react';
import shared from './CatchTheGlow.module.css';
import styles from './CloudFloat.module.css';

export const ROUND_MS = 30_000;

// The game world, in canvas pixels (4:3 like the screen). The canvas scales to fit.
export const WIDTH = 400;
export const HEIGHT = 300;
const GRAVITY = 0.075; // per frame at 60 fps: low = floaty
const FLAP = -2.1; // a tap (negative = up)
const MAX_FALL = 1.7;
const SPEED = 1.1; // clouds move left this much per frame
const GAP = 115; // the gap between top and bottom cloud (big = easy)
const CLOUD_WIDTH = 46;
const CLOUD_SPACING = 170;
const PET_X = 80;
const PET_RADIUS = 12;
const HIT_RADIUS = PET_RADIUS - 2; // a little forgiving: a graze on the outline doesn't count
const BOUNCE = 1.2; // speed after bouncing off the top or bottom edge
const FRAME_MS = 1000 / 60;
const CRASH_PAUSE_MS = 800; // show the dizzy face for a moment before "BONK!"

// The clock, read only from the game loop and taps (never while rendering).
const clock = () => Date.now();

export const newWorld = () => ({ y: HEIGHT / 2, vy: 0, clouds: [], stars: 0, crashed: false });

/** Does a circle at (cx, cy) touch the rectangle? (Closest point on the box to the centre.) */
function circleHitsRect(cx, cy, r, left, top, right, bottom) {
  const nx = Math.max(left, Math.min(cx, right));
  const ny = Math.max(top, Math.min(cy, bottom));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}

/** Does Lumo touch this cloud's top or bottom wall? */
export function hitsCloud(y, c) {
  const left = c.x;
  const right = c.x + CLOUD_WIDTH;
  return (
    circleHitsRect(PET_X, y, HIT_RADIUS, left, -Infinity, right, c.gapTop) ||
    circleHitsRect(PET_X, y, HIT_RADIUS, left, c.gapTop + GAP, right, Infinity)
  );
}

/**
 * Move the world forward. `k` = how many 60 fps frames passed (1 at 60 Hz, 0.5 at
 * 120 Hz), so the game runs at the same speed on every screen. Changes `w` in place.
 * Sets `w.crashed` when Lumo touches a cloud (the round is over; nothing moves after).
 */
export function step(w, now, k = 1, random = Math.random) {
  if (w.crashed) return;

  // Gravity pulls Lumo down a little more each frame.
  w.vy = Math.min(w.vy + GRAVITY * k, MAX_FALL);
  w.y += w.vy * k;
  // The top and bottom edges bounce Lumo back (never off screen, never a crash).
  if (w.y < PET_RADIUS) {
    w.y = PET_RADIUS;
    w.vy = BOUNCE;
  }
  if (w.y > HEIGHT - PET_RADIUS) {
    w.y = HEIGHT - PET_RADIUS;
    w.vy = -BOUNCE;
  }

  // A new pair of clouds once the last one has moved far enough.
  const last = w.clouds[w.clouds.length - 1];
  if (!last || WIDTH - last.x >= CLOUD_SPACING) {
    w.clouds.push({ x: WIDTH, gapTop: 30 + random() * (HEIGHT - GAP - 60), passed: false });
  }

  for (const c of w.clouds) {
    c.x -= SPEED * k;
    if (hitsCloud(w.y, c)) {
      w.crashed = true; // BONK: the round ends
      return;
    }
    if (!c.passed && c.x + CLOUD_WIDTH < PET_X - PET_RADIUS) {
      c.passed = true; // made it through the gap: catch its star
      w.stars += 1;
    }
  }
  w.clouds = w.clouds.filter((c) => c.x + CLOUD_WIDTH > 0);
}

// Palette colours from CSS variables (canvas can't use var() directly).
function readColors(el) {
  const css = getComputedStyle(el);
  const v = (name) => css.getPropertyValue(name).trim();
  return { sky: v('--screen'), cloud: v('--cream'), ink: v('--plum-ink'), pet: v('--cotton-candy'), star: v('--butter') };
}

function draw(ctx, w, now, col) {
  ctx.fillStyle = col.sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.lineWidth = 2;
  ctx.strokeStyle = col.ink;
  for (const c of w.clouds) {
    ctx.fillStyle = col.cloud;
    ctx.beginPath();
    ctx.roundRect(c.x, -12, CLOUD_WIDTH, c.gapTop + 12, 12);
    ctx.roundRect(c.x, c.gapTop + GAP, CLOUD_WIDTH, HEIGHT - c.gapTop - GAP + 12, 12);
    ctx.fill();
    ctx.stroke();
    if (!c.passed) {
      // a little diamond star in the middle of the gap
      const sx = c.x + CLOUD_WIDTH / 2;
      const sy = c.gapTop + GAP / 2;
      ctx.fillStyle = col.star;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx + 6, sy);
      ctx.lineTo(sx, sy + 7);
      ctx.lineTo(sx - 6, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  const x = PET_X;
  ctx.fillStyle = col.pet;
  ctx.beginPath();
  ctx.arc(x, w.y, PET_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col.ink;
  if (w.crashed) {
    // dizzy eyes: two little x's
    ctx.beginPath();
    for (const ex of [x + 3, x + 8]) {
      ctx.moveTo(ex - 2, w.y - 6);
      ctx.lineTo(ex + 2, w.y - 2);
      ctx.moveTo(ex + 2, w.y - 6);
      ctx.lineTo(ex - 2, w.y - 2);
    }
    ctx.stroke();
  } else {
    ctx.fillRect(x + 2, w.y - 5, 3, 3);
    ctx.fillRect(x + 7, w.y - 5, 3, 3);
  }
}

export default function CloudFloat({ onFinish, best = 0, canPlay = true, note = '', onBack, random = Math.random }) {
  const [phase, setPhase] = useState('ready'); // 'ready' | 'playing' | 'done'
  const [stars, setStars] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_MS / 1000);
  const [newBest, setNewBest] = useState(false);
  const [bonked, setBonked] = useState(false); // the last round ended by touching a cloud

  const world = useRef(newWorld());
  const startAt = useRef(0);
  const canvasRef = useRef(null);
  const againRef = useRef(null);
  const props = useRef({ onFinish, best, random });

  useEffect(() => {
    props.current = { onFinish, best, random };
  }, [onFinish, best, random]);

  // Keyboard users: focus the game when a round starts, "Play again" when it ends.
  useEffect(() => {
    if (phase === 'playing') canvasRef.current?.focus();
    if (phase === 'done') againRef.current?.focus();
  }, [phase]);

  // The game loop: about 60 times a second while playing. (State is only set from
  // the animation-frame callback, never directly in the effect.)
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d') ?? null; // null in tests (no canvas)
    const colors = canvas ? readColors(canvas) : null;
    let frame = 0;
    let last = clock();
    let shownStars = 0;
    let shownSeconds = ROUND_MS / 1000;
    let crashedAt = 0;

    const tick = () => {
      const now = clock();
      const k = Math.min(3, (now - last) / FRAME_MS); // cap: a slow frame never teleports
      last = now;
      const w = world.current;
      step(w, now, k, props.current.random);
      if (ctx) draw(ctx, w, now, colors);

      if (w.stars !== shownStars) {
        shownStars = w.stars;
        setStars(w.stars);
      }
      const elapsed = now - startAt.current;
      const seconds = Math.max(0, Math.ceil((ROUND_MS - elapsed) / 1000));
      if (seconds !== shownSeconds) {
        shownSeconds = seconds;
        setTimeLeft(seconds);
      }

      // The round ends on a crash (after a short pause to see the dizzy face) or at 30 s.
      if (w.crashed && !crashedAt) crashedAt = now;
      if ((crashedAt && now - crashedAt >= CRASH_PAUSE_MS) || (!w.crashed && elapsed >= ROUND_MS)) {
        setBonked(w.crashed);
        setPhase('done');
        setNewBest(w.stars > props.current.best);
        props.current.onFinish?.(w.stars);
        return; // stop the loop
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame); // leaving the tab mid-round: just stop, no reward
  }, [phase]);

  const start = () => {
    if (!canPlay || phase === 'playing') return;
    world.current = newWorld();
    startAt.current = clock();
    setStars(0);
    setNewBest(false);
    setTimeLeft(ROUND_MS / 1000);
    setPhase('playing');
  };

  const flap = () => {
    if (phase === 'playing' && !world.current.crashed) world.current.vy = FLAP;
  };

  const startButton = (label, ref) => (
    <>
      <button ref={ref} type="button" className={shared.start} aria-disabled={!canPlay} onClick={start}>
        {label}
      </button>
      {note && <p className={shared.note}>{note}</p>}
    </>
  );

  const backButton = onBack && (
    <button type="button" className={shared.back} onClick={onBack}>
      ← Games
    </button>
  );

  if (phase === 'playing') {
    return (
      <div className={shared.game}>
        <div className={shared.header}>
          <span>CLOUD FLOAT</span>
          <span aria-live="polite">STARS {stars}</span>
        </div>
        <div className={styles.stage}>
          {/* data-no-swipe: for the planned swipe-between-tabs (#38) */}
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            width={WIDTH}
            height={HEIGHT}
            tabIndex={0}
            data-no-swipe=""
            aria-label="Cloud Float: tap, or press Space, to float up"
            onPointerDown={(e) => {
              e.preventDefault();
              flap();
            }}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
                e.preventDefault();
                flap();
              }
            }}
          />
        </div>
        <div className={shared.footer}>
          <span>TAP TO FLOAT!</span>
          <span>{timeLeft}s</span>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className={`${shared.game} ${shared.result}`}>
        <div className={shared.group}>
          <p className={shared.title}>{bonked ? 'BONK! ☁️' : "TIME'S UP!"}</p>
          <p className={shared.big}>
            You caught {stars} {stars === 1 ? 'star' : 'stars'}!
          </p>
          {newBest ? <p className={shared.best}>NEW BEST! ✨</p> : <p className={shared.small}>Best: {best}</p>}
        </div>
        <div className={shared.group}>
          {startButton('Play again', againRef)}
          {backButton}
        </div>
      </div>
    );
  }

  return (
    <div className={`${shared.game} ${shared.panel}`}>
      <p className={shared.title}>☁️ CLOUD FLOAT</p>
      <p className={shared.small}>Tap to float through the gaps. Don&apos;t touch the clouds!</p>
      <p className={shared.small}>Best: {best}</p>
      {startButton('Start')}
      {backButton}
    </div>
  );
}

'use client';

// components/FloatGame.jsx — "Cloud Float", a calm tap-to-float mini-game.
//
// Tap (or press Space) to make the pet float up. Float through the gaps
// between the clouds to collect stars. Bumping a cloud never ends the game:
// the pet just wobbles and misses that star. One round lasts 60 seconds.
//
// Props:
//   onFinish(seconds)  called when a round ends, with how long it lasted.
//                      The parent turns this into friendship (daily limit etc).

import { useEffect, useRef, useState } from 'react';

// ---- Settings (tweak these to make it easier or harder) ----
const WIDTH = 320;
const HEIGHT = 480;
const GRAVITY = 0.12;        // how fast the pet drifts down (low = floaty)
const FLAP = -3.2;           // how strong a tap is (negative = up)
const MAX_FALL = 2.5;        // falling never gets faster than this
const SPEED = 1.2;           // how fast the clouds move left
const GAP = 170;             // size of the gap between clouds (big = easy)
const CLOUD_WIDTH = 60;
const CLOUD_SPACING = 200;   // distance between cloud columns
const PET_X = 80;            // the pet stays at this x; the world moves instead
const PET_RADIUS = 16;
const ROUND_SECONDS = 60;
const WOBBLE_MS = 600;       // how long the pet wobbles after a bump

function newGame(now) {
  return {
    y: HEIGHT / 2,   // pet's height
    vy: 0,           // pet's speed up/down
    clouds: [],      // [ { x, gapTop, passed, bumped } ]
    stars: 0,
    lastStars: 0,
    wobbleUntil: 0,
    startedAt: now,
    lastSecondsLeft: ROUND_SECONDS,
  };
}

// Move everything forward by one frame. Returns nothing; changes `g` directly.
function update(g, now) {
  // 1. Gravity pulls the pet down, a little more each frame.
  g.vy = Math.min(g.vy + GRAVITY, MAX_FALL);
  g.y += g.vy;

  // 2. Soft edges: the pet can't leave the screen. The ground gives a small bounce.
  if (g.y < PET_RADIUS) {
    g.y = PET_RADIUS;
    g.vy = 0;
  }
  if (g.y > HEIGHT - PET_RADIUS) {
    g.y = HEIGHT - PET_RADIUS;
    g.vy = FLAP / 2;
  }

  // 3. Add a new cloud column when the last one has moved far enough.
  const last = g.clouds[g.clouds.length - 1];
  if (!last || WIDTH - last.x >= CLOUD_SPACING) {
    const gapTop = 60 + Math.random() * (HEIGHT - GAP - 120);
    g.clouds.push({ x: WIDTH, gapTop, passed: false, bumped: false });
  }

  // 4. Move clouds left, check bumps and stars.
  for (const c of g.clouds) {
    c.x -= SPEED;

    const overlapsX = PET_X + PET_RADIUS > c.x && PET_X - PET_RADIUS < c.x + CLOUD_WIDTH;
    const insideGap = g.y - PET_RADIUS > c.gapTop && g.y + PET_RADIUS < c.gapTop + GAP;

    if (overlapsX && !insideGap && !c.bumped) {
      c.bumped = true;              // gentle: no game over, just no star
      g.wobbleUntil = now + WOBBLE_MS;
    }

    if (!c.passed && c.x + CLOUD_WIDTH < PET_X - PET_RADIUS) {
      c.passed = true;
      if (!c.bumped) g.stars += 1;
    }
  }

  // 5. Forget clouds that have left the screen.
  g.clouds = g.clouds.filter((c) => c.x + CLOUD_WIDTH > 0);
}

// Paint one frame.
function draw(ctx, g, now) {
  // Sky
  ctx.fillStyle = '#cfe9ff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Clouds: a top part and a bottom part, with the gap between
  ctx.fillStyle = '#ffffff';
  for (const c of g.clouds) {
    ctx.beginPath();
    ctx.roundRect(c.x, -20, CLOUD_WIDTH, c.gapTop + 20, 20);
    ctx.roundRect(c.x, c.gapTop + GAP, CLOUD_WIDTH, HEIGHT - c.gapTop - GAP + 20, 20);
    ctx.fill();
  }

  // Pet (a placeholder blob until the designer's art is in)
  const wobble = now < g.wobbleUntil ? Math.sin(now / 40) * 3 : 0;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(PET_X + wobble, g.y, PET_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#333333';
  ctx.beginPath();
  ctx.arc(PET_X + wobble + 5, g.y - 4, 2.5, 0, Math.PI * 2);
  ctx.arc(PET_X + wobble + 12, g.y - 4, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

export default function FloatGame({ onFinish }) {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);          // game data lives here, NOT in state
  const onFinishRef = useRef(onFinish);
  const [status, setStatus] = useState('ready');   // 'ready' | 'playing' | 'done'
  const [stars, setStars] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // The game loop: runs about 60 times a second while playing.
  useEffect(() => {
    if (status !== 'playing') return;
    const ctx = canvasRef.current.getContext('2d');
    let frameId;

    const tick = (now) => {
      const g = gameRef.current;
      update(g, now);
      draw(ctx, g, now);

      // Only update React state when a number on screen actually changes.
      if (g.stars !== g.lastStars) {
        g.lastStars = g.stars;
        setStars(g.stars);
      }
      const left = Math.max(0, ROUND_SECONDS - Math.floor((now - g.startedAt) / 1000));
      if (left !== g.lastSecondsLeft) {
        g.lastSecondsLeft = left;
        setSecondsLeft(left);
      }

      if (left === 0) {
        setStatus('done');
        onFinishRef.current?.(ROUND_SECONDS);
        return;                       // stop the loop
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);   // stop if the screen closes
  }, [status]);

  function tap() {
    if (status !== 'playing') {
      gameRef.current = newGame(performance.now());
      setStars(0);
      setSecondsLeft(ROUND_SECONDS);
      setStatus('playing');
    }
    gameRef.current.vy = FLAP;
  }

  return (
    <div style={{ position: 'relative', width: WIDTH, height: HEIGHT }}>
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        tabIndex={0}
        onPointerDown={tap}
        onKeyDown={(e) => {
          if (e.code === 'Space') {
            e.preventDefault();
            tap();
          }
        }}
        style={{ display: 'block', borderRadius: 16, background: '#cfe9ff', touchAction: 'none' }}
      />

      <div style={{ position: 'absolute', top: 8, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', pointerEvents: 'none' }}>
        <span>⭐ {stars}</span>
        <span>⏱ {secondsLeft}s</span>
      </div>

      {status !== 'playing' && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', whiteSpace: 'pre-line', pointerEvents: 'none' }}>
          {status === 'ready' ? 'Tap to float!' : `Great flying! You got ${stars} ⭐\nTap to play again`}
        </div>
      )}
    </div>
  );
}

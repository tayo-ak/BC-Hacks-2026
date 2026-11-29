// Cloud Float's game rules (components/games/CloudFloat.jsx: newWorld, step, hitsCloud).
// Pure functions, no screen needed.

import { describe, it, expect } from 'vitest';
import { HEIGHT, WIDTH, hitsCloud, newWorld, step } from '@/components/games/CloudFloat';

const GAP = 115; // same as the game
const PET_X = 80;
const gapTopFor = (random) => 30 + random * (HEIGHT - GAP - 60);
const middleOfGap = gapTopFor(0.5) + GAP / 2;

/** Hold Lumo at height y (as if the child taps just right) for `frames` frames. */
function holdAt(w, y, frames, random = () => 0.5) {
  for (let i = 0; i < frames && !w.crashed; i++) {
    step(w, i * 16, 1, random);
    w.y = y;
    w.vy = 0;
  }
  return w;
}

describe('Cloud Float rules', () => {
  it('flying through the middle of every gap catches stars and never crashes', () => {
    const w = holdAt(newWorld(), middleOfGap, 2000);
    expect(w.crashed).toBe(false);
    expect(w.stars).toBeGreaterThan(3);
  });

  it('touching a cloud wall ends the round, and nothing moves after that', () => {
    const w = holdAt(newWorld(), 15, 2000); // up high, inside the top cloud's height
    expect(w.crashed).toBe(true);
    const frozen = JSON.stringify(w);
    step(w, 99_999);
    expect(JSON.stringify(w)).toBe(frozen);
  });

  it('the hit check is exact: the edge of a gap crashes, a little inside it does not', () => {
    const cloud = { x: PET_X - 10, gapTop: 100, passed: false };
    expect(hitsCloud(150, cloud)).toBe(false); // middle of the gap (100–215)
    expect(hitsCloud(100, cloud)).toBe(true); // centre level with the top wall
    expect(hitsCloud(112, cloud)).toBe(false); // just clear (a graze on the outline is forgiven)
    expect(hitsCloud(203, cloud)).toBe(false); // 12 px above the bottom wall: clear
    expect(hitsCloud(208, cloud)).toBe(true); // 7 px above it: too close
    expect(hitsCloud(150, { ...cloud, x: PET_X + 30 })).toBe(false); // cloud not reached yet
  });

  it('the bottom edge bounces Lumo back up (no crash)', () => {
    const w = newWorld();
    w.clouds = [{ x: WIDTH + 500, gapTop: 0, passed: false }]; // keep clouds away
    w.y = HEIGHT - 13;
    w.vy = 5;
    step(w, 0, 1, () => 0.5);
    expect(w.crashed).toBe(false);
    expect(w.y).toBeLessThanOrEqual(HEIGHT);
    expect(w.vy).toBeLessThan(0); // now moving up
  });

  it('the top edge bounces Lumo back down (no crash)', () => {
    const w = newWorld();
    w.clouds = [{ x: WIDTH + 500, gapTop: 0, passed: false }];
    w.y = 13;
    w.vy = -5;
    step(w, 0, 1, () => 0.5);
    expect(w.crashed).toBe(false);
    expect(w.y).toBeGreaterThanOrEqual(0);
    expect(w.vy).toBeGreaterThan(0); // now moving down
  });

  it('clouds come in from the right and are forgotten once off screen', () => {
    const w = holdAt(newWorld(), middleOfGap, 3000);
    expect(w.clouds.every((c) => c.x > -60 && c.x <= WIDTH)).toBe(true);
    expect(w.clouds.length).toBeLessThan(5);
  });

  it('runs at the same speed at 60 Hz and 120 Hz', () => {
    const at60 = newWorld();
    const at120 = newWorld();
    for (let i = 0; i < 60; i++) step(at60, i * 16, 1, () => 0.5);
    for (let i = 0; i < 120; i++) step(at120, i * 8, 0.5, () => 0.5);
    expect(at120.clouds[0].x).toBeCloseTo(at60.clouds[0].x, 0);
    expect(at120.y).toBeCloseTo(at60.y, -1);
  });
});

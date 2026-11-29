// @vitest-environment jsdom
// Catch the Glow (components/games/CatchTheGlow.jsx): pure helpers + the game itself.
// Fake timers + an injected `random` make the game deterministic.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import CatchTheGlow, { CELLS, ROUND_MS, lightMs, nextCell } from '@/components/games/CatchTheGlow';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

/** A "random" that cycles through fixed values, so we know where each light appears. */
const sequence = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

const cells = () => screen.getAllByRole('button', { name: /light|empty square/i });
const litIndex = () => cells().findIndex((c) => /light!/i.test(c.getAttribute('aria-label')));
const start = () => fireEvent.click(screen.getByRole('button', { name: 'Start' }));

describe('helpers', () => {
  it('nextCell stays within 0–8 and never repeats the previous square', () => {
    for (let prev = 0; prev < CELLS; prev++) {
      for (const r of [0, 0.2, 0.5, 0.8, 0.9999, 1]) {
        const c = nextCell(prev, () => r);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThan(CELLS);
        expect(c).not.toBe(prev);
      }
    }
    expect(nextCell(null, () => 0)).toBe(0);
    expect(nextCell(null, () => 0.9999)).toBe(8);
  });

  it('lightMs goes from 1100 ms to 650 ms over the round and never below', () => {
    expect(lightMs(0)).toBe(1100);
    expect(lightMs(ROUND_MS / 2)).toBe(875);
    expect(lightMs(ROUND_MS)).toBe(650);
    expect(lightMs(ROUND_MS * 2)).toBe(650);
    expect(lightMs(-5)).toBe(1100);
  });
});

describe('the game', () => {
  it('starts on a ready screen with the best score, then shows a 3×3 board', () => {
    render(<CatchTheGlow best={7} onFinish={vi.fn()} random={sequence(0)} />);
    expect(screen.getByText(/catch the glow/i)).toBeTruthy();
    expect(screen.getByText('Best: 7')).toBeTruthy();
    start();
    expect(cells()).toHaveLength(9);
    expect(litIndex()).toBe(0);
    expect(screen.getByText('SCORE 0')).toBeTruthy();
  });

  it('tapping the light gives +1; tapping an empty square does nothing', async () => {
    render(<CatchTheGlow onFinish={vi.fn()} random={sequence(0)} />);
    start();
    fireEvent.click(cells()[5]); // empty
    expect(screen.getByText('SCORE 0')).toBeTruthy();
    fireEvent.click(cells()[litIndex()]);
    expect(screen.getByText('SCORE 1')).toBeTruthy();
    expect(litIndex()).toBe(-1); // caught: gone
    await advance(200);
    expect(litIndex()).not.toBe(-1); // the next light comes quickly
  });

  it('a missed light just fades and the next one comes (no points lost)', async () => {
    render(<CatchTheGlow onFinish={vi.fn()} random={sequence(0.5)} />);
    start();
    fireEvent.click(cells()[litIndex()]);
    await advance(200);
    const first = litIndex();
    await advance(1200); // let it fade
    expect(screen.getByText('SCORE 1')).toBeTruthy();
    await advance(300);
    expect(litIndex()).not.toBe(-1);
    expect(litIndex()).not.toBe(first); // it moved
  });

  it('after 30 s the round ends: onFinish called ONCE with the score', async () => {
    const onFinish = vi.fn();
    render(<CatchTheGlow onFinish={onFinish} random={sequence(0.1, 0.6, 0.3)} />);
    start();
    fireEvent.click(cells()[litIndex()]);
    await advance(200);
    fireEvent.click(cells()[litIndex()]);
    await advance(ROUND_MS);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(2);
    expect(screen.getByText(/time's up/i)).toBeTruthy();
    expect(screen.getByText('You caught 2 lights!')).toBeTruthy();
    await advance(5000);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0); // nothing left running
  });

  it('shows "NEW BEST!" when the best score is beaten, otherwise the best', async () => {
    const { unmount } = render(<CatchTheGlow best={0} onFinish={vi.fn()} random={sequence(0.2)} />);
    start();
    fireEvent.click(cells()[litIndex()]);
    await advance(ROUND_MS + 300);
    expect(screen.getByText(/new best/i)).toBeTruthy();
    unmount();

    render(<CatchTheGlow best={50} onFinish={vi.fn()} random={sequence(0.2)} />);
    start();
    await advance(ROUND_MS + 300);
    expect(screen.queryByText(/new best/i)).toBeNull();
    expect(screen.getByText('Best: 50')).toBeTruthy();
  });

  it("can't start when canPlay is false (and shows the note)", () => {
    render(<CatchTheGlow canPlay={false} note="Lumo needs a rest! Try a task instead" onFinish={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Start' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(screen.queryAllByRole('button', { name: /empty square|light/i })).toHaveLength(0);
    expect(screen.getByText('Lumo needs a rest! Try a task instead')).toBeTruthy();
  });

  it('Start calls onStart (to pay for the round); if it returns false the round doesn\'t start', () => {
    const onStart = vi.fn(() => false);
    render(<CatchTheGlow onFinish={vi.fn()} onStart={onStart} random={sequence(0.3)} />);
    start();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole('button', { name: /empty square|light/i })).toHaveLength(0);
    onStart.mockReturnValue(true);
    start();
    expect(cells()).toHaveLength(9);
  });

  it('leaving mid-round: no reward, no timers left', async () => {
    const onFinish = vi.fn();
    const { unmount } = render(<CatchTheGlow onFinish={onFinish} random={sequence(0.4)} />);
    start();
    await advance(5000);
    unmount();
    await advance(ROUND_MS);
    expect(onFinish).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('moves keyboard focus to the board on Start and to Play again at the end', async () => {
    render(<CatchTheGlow onFinish={vi.fn()} random={sequence(0.3)} />);
    expect(document.activeElement).toBe(document.body); // no focus stealing on first load
    start();
    expect(cells()).toContain(document.activeElement);
    await advance(ROUND_MS + 300);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play again' }));
  });

  it('Play again starts a fresh round at 0', async () => {
    render(<CatchTheGlow onFinish={vi.fn()} random={sequence(0.7)} />);
    start();
    fireEvent.click(cells()[litIndex()]);
    await advance(ROUND_MS + 300);
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('SCORE 0')).toBeTruthy();
    expect(screen.getByText('30s')).toBeTruthy();
  });
});

// @vitest-environment jsdom
// Games tab (components/tabs/GamesTab.jsx): rounds per day, the reward, the best score.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import GamesTab, { BEST_KEY } from '@/components/tabs/GamesTab';
import { ROUND_MS } from '@/components/games/CatchTheGlow';

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const renderTab = (props = {}) => {
  const actions = { completeActivity: vi.fn() };
  const view = render(<GamesTab gameRoundsLeftToday={3} actions={actions} {...props} />);
  return { actions, ...view };
};

const playRound = async () => {
  fireEvent.click(screen.getByRole('button', { name: /start|play again/i }));
  const lit = screen.getAllByRole('button').find((b) => /light!/i.test(b.getAttribute('aria-label') ?? ''));
  fireEvent.click(lit); // catch one light
  await advance(ROUND_MS + 300);
};

describe('GamesTab', () => {
  it('shows Catch the Glow, a Start button and the rounds left', () => {
    renderTab();
    expect(screen.getByText(/catch the glow/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start' }).getAttribute('aria-disabled')).toBe('false');
    expect(screen.getByText('3 rounds left today')).toBeTruthy();
  });

  it('says "1 round" (singular) when one is left', () => {
    renderTab({ gameRoundsLeftToday: 1 });
    expect(screen.getByText('1 round left today')).toBeTruthy();
  });

  it('at 0 rounds: "Lumo needs a rest! Try a task instead" and Start is disabled', () => {
    renderTab({ gameRoundsLeftToday: 0 });
    expect(screen.getByText('Lumo needs a rest! Try a task instead')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('a finished round gives the reward through the contract (completeActivity)', async () => {
    const { actions } = renderTab();
    await playRound();
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
    expect(actions.completeActivity).toHaveBeenCalledWith('catch-the-glow');
  });

  it('after the last round of the day: "needs a rest" and Play again does nothing', async () => {
    const { actions, rerender } = renderTab({ gameRoundsLeftToday: 1 });
    await playRound();
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
    // the store now says 0 rounds left (completeActivity is mocked here, so pass it in)
    rerender(<GamesTab gameRoundsLeftToday={0} actions={actions} />);
    expect(screen.getByText('Lumo needs a rest! Try a task instead')).toBeTruthy();
    const again = screen.getByRole('button', { name: 'Play again' });
    expect(again.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(again);
    expect(screen.queryAllByRole('button', { name: /empty square|light/i })).toHaveLength(0);
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
  });

  it('saves a new best score and reads it back next time', async () => {
    const { unmount } = renderTab();
    await playRound();
    expect(window.localStorage.getItem(BEST_KEY)).toBe('1');
    unmount();
    renderTab();
    expect(screen.getByText('Best: 1')).toBeTruthy();
  });

  it('ignores a broken saved best score', () => {
    window.localStorage.setItem(BEST_KEY, 'lots');
    renderTab();
    expect(screen.getByText('Best: 0')).toBeTruthy();
  });
});

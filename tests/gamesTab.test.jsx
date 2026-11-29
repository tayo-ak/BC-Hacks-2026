// @vitest-environment jsdom
// Games tab (components/tabs/GamesTab.jsx): the picker, both games, shared rounds
// per day, the reward, and each game's best score.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import GamesTab, { BEST_KEY, bestKey } from '@/components/tabs/GamesTab';
import { ROUND_MS } from '@/components/games/CatchTheGlow';
import { ROUND_MS as FLOAT_ROUND_MS, RESTART_GUARD_MS } from '@/components/games/CloudFloat';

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

const open = (title) => fireEvent.click(screen.getByRole('button', { name: new RegExp(title, 'i') }));

const playGlowRound = async () => {
  fireEvent.click(screen.getByRole('button', { name: /start|play again/i }));
  const lit = screen.getAllByRole('button').find((b) => /light!/i.test(b.getAttribute('aria-label') ?? ''));
  fireEvent.click(lit); // catch one light
  await advance(ROUND_MS + 300);
};

describe('the picker', () => {
  it('shows both games, their best scores and the rounds left today', () => {
    window.localStorage.setItem(bestKey('cloud-float'), '4');
    renderTab();
    expect(screen.getByText('PICK A GAME')).toBeTruthy();
    expect(screen.getByRole('button', { name: /catch the glow.*best: 0/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /cloud float.*best: 4/i })).toBeTruthy();
    expect(screen.getByText('3 rounds left today')).toBeTruthy();
  });

  it('says "1 round" (singular) when one is left', () => {
    renderTab({ gameRoundsLeftToday: 1 });
    expect(screen.getByText('1 round left today')).toBeTruthy();
  });

  it('opens a game, and "← Games" goes back to the picker', () => {
    renderTab();
    open('cloud float');
    expect(screen.getByText('☁️ CLOUD FLOAT')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '← Games' }));
    expect(screen.getByText('PICK A GAME')).toBeTruthy();
  });
});

describe('Catch the Glow', () => {
  it('shows a Start button and the rounds left', () => {
    renderTab();
    open('catch the glow');
    expect(screen.getByRole('button', { name: 'Start' }).getAttribute('aria-disabled')).toBe('false');
    expect(screen.getByText('3 rounds left today')).toBeTruthy();
  });

  it('at 0 rounds: "Lumo needs a rest! Try a task instead" and Start is disabled', () => {
    renderTab({ gameRoundsLeftToday: 0 });
    open('catch the glow');
    expect(screen.getByText('Lumo needs a rest! Try a task instead')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('a finished round gives the reward through the contract (completeActivity)', async () => {
    const { actions } = renderTab();
    open('catch the glow');
    await playGlowRound();
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
    expect(actions.completeActivity).toHaveBeenCalledWith('catch-the-glow');
  });

  it('after the last round of the day: "needs a rest" and Play again does nothing', async () => {
    const { actions, rerender } = renderTab({ gameRoundsLeftToday: 1 });
    open('catch the glow');
    await playGlowRound();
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
    open('catch the glow');
    await playGlowRound();
    expect(window.localStorage.getItem(BEST_KEY)).toBe('1');
    unmount();
    renderTab();
    expect(screen.getByRole('button', { name: /catch the glow.*best: 1/i })).toBeTruthy();
  });

  it('ignores a broken saved best score', () => {
    window.localStorage.setItem(BEST_KEY, 'lots');
    renderTab();
    expect(screen.getByRole('button', { name: /catch the glow.*best: 0/i })).toBeTruthy();
  });
});

describe('Cloud Float', () => {
  it('a round ends (BONK! or time up) and gives the reward through the contract, once', async () => {
    const { actions } = renderTab();
    open('cloud float');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    const game = screen.getByLabelText(/cloud float: tap/i);
    fireEvent.pointerDown(game); // float up
    fireEvent.keyDown(game, { key: ' ' });
    expect(screen.getByText('30s')).toBeTruthy();

    // Nobody taps after that, so Lumo sinks into a cloud's bottom wall: BONK.
    await advance(FLOAT_ROUND_MS + 300);
    expect(screen.getByText(/BONK!/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy();
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
    expect(actions.completeActivity).toHaveBeenCalledWith('cloud-float');
  });

  it('ArrowUp and Enter float too; a held-down key (auto-repeat) is ignored', () => {
    renderTab();
    open('cloud float');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    const game = screen.getByLabelText(/cloud float: tap/i);
    for (const key of ['ArrowUp', 'Enter', ' ']) {
      // preventDefault is called (the page doesn't scroll), for normal and repeated presses
      expect(fireEvent.keyDown(game, { key })).toBe(false);
      expect(fireEvent.keyDown(game, { key, repeat: true })).toBe(false);
    }
    expect(fireEvent.keyDown(game, { key: 'a' })).toBe(true); // other keys left alone
  });

  it('"Play again" ignores a press straight after the round ends (no accidental skip)', async () => {
    const { actions } = renderTab();
    open('cloud float');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    // Step forward until the result screen appears…
    for (let i = 0; i < 400 && !screen.queryByText(/BONK!/); i++) await advance(50);
    expect(screen.getByText(/BONK!/)).toBeTruthy();

    // …then press Play again right away (like a child still mashing Space): ignored.
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText(/BONK!/)).toBeTruthy();
    expect(screen.queryByLabelText(/cloud float: tap/i)).toBeNull();

    // A moment later it works.
    await advance(RESTART_GUARD_MS + 100);
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByLabelText(/cloud float: tap/i)).toBeTruthy(); // a new round started
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
  });

  it('keeps its own best score (Catch the Glow\'s is untouched)', async () => {
    window.localStorage.setItem(BEST_KEY, '7');
    window.localStorage.setItem(bestKey('cloud-float'), '2');
    renderTab();
    expect(screen.getByRole('button', { name: /catch the glow.*best: 7/i })).toBeTruthy();
    open('cloud float');
    expect(screen.getByText('Best: 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await advance(FLOAT_ROUND_MS + 300); // bonks with 0 stars: not a new best
    expect(screen.getByText('Best: 2')).toBeTruthy();
    expect(window.localStorage.getItem(bestKey('cloud-float'))).toBe('2');
    expect(window.localStorage.getItem(BEST_KEY)).toBe('7');
  });

  it('shares the daily rounds: at 0 rounds Start is disabled and nothing happens', async () => {
    const { actions } = renderTab({ gameRoundsLeftToday: 0 });
    open('cloud float');
    const start = screen.getByRole('button', { name: 'Start' });
    expect(start.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(start);
    await advance(FLOAT_ROUND_MS + 300);
    expect(screen.queryByLabelText(/cloud float: tap/i)).toBeNull();
    expect(actions.completeActivity).not.toHaveBeenCalled();
  });

  it('leaving mid-round gives no reward and leaves nothing running', async () => {
    const { actions, unmount } = renderTab();
    open('cloud float');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await advance(5000);
    unmount();
    await advance(FLOAT_ROUND_MS);
    expect(actions.completeActivity).not.toHaveBeenCalled();
  });
});

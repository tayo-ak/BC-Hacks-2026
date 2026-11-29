// @vitest-environment jsdom
// Games tab (components/tabs/GamesTab.jsx): the picker, both games, free rounds per
// day then Glow, the reward, and each game's best score.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import GamesTab, { BEST_KEY, bestKey } from '@/components/tabs/GamesTab';
import { GLOW, OUT_OF_GLOW_TEXT } from '@/lib/contract';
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
  const actions = { completeActivity: vi.fn(), startGameRound: vi.fn(() => true) };
  const onTabChange = vi.fn();
  const view = render(<GamesTab gameRoundsLeftToday={3} glow={0} actions={actions} onTabChange={onTabChange} {...props} />);
  return { actions, onTabChange, ...view };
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
    expect(screen.getByText('3 free rounds left today')).toBeTruthy();
  });

  it('says "1 free round" (singular) when one is left', () => {
    renderTab({ gameRoundsLeftToday: 1 });
    expect(screen.getByText('1 free round left today')).toBeTruthy();
  });

  it('no free rounds but enough Glow: shows the price of an extra round', () => {
    renderTab({ gameRoundsLeftToday: 0, glow: 12 });
    expect(screen.getByText(`Extra round: ${GLOW.gameRoundCost} ✨ Glow · you have 12`)).toBeTruthy();
  });

  it('out of Glow: the gentle message, and "Go to Tasks" switches to the Tasks tab', () => {
    const { onTabChange } = renderTab({ gameRoundsLeftToday: 0, glow: GLOW.gameRoundCost - 1 });
    expect(screen.getByRole('status', { name: OUT_OF_GLOW_TEXT })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to Tasks' }));
    expect(onTabChange).toHaveBeenCalledWith('tasks');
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
  it('shows a Start button and the free rounds left', () => {
    renderTab();
    open('catch the glow');
    expect(screen.getByRole('button', { name: 'Start' }).getAttribute('aria-disabled')).toBe('false');
    expect(screen.getByText('3 free rounds left today')).toBeTruthy();
  });

  it('Start pays for the round first (actions.startGameRound)', () => {
    const { actions } = renderTab();
    open('catch the glow');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(actions.startGameRound).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button', { name: /empty square|light/i })).toHaveLength(9);
  });

  it('if the round can\'t be paid, it doesn\'t start', () => {
    const { actions } = renderTab();
    actions.startGameRound.mockReturnValue(false);
    open('catch the glow');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.queryAllByRole('button', { name: /empty square|light/i })).toHaveLength(0);
  });

  it('0 free rounds + enough Glow: Start works (a paid round)', () => {
    const { actions } = renderTab({ gameRoundsLeftToday: 0, glow: GLOW.gameRoundCost });
    open('catch the glow');
    const start = screen.getByRole('button', { name: 'Start' });
    expect(start.getAttribute('aria-disabled')).toBe('false');
    fireEvent.click(start);
    expect(actions.startGameRound).toHaveBeenCalledTimes(1);
  });

  it('out of Glow: the games don\'t open (nothing to play), the message + Go to Tasks show instead', () => {
    const { actions, onTabChange } = renderTab({ gameRoundsLeftToday: 0, glow: 0 });
    const card = screen.getByRole('button', { name: /catch the glow/i });
    expect(card.getAttribute('aria-disabled')).toBe('true');
    open('catch the glow');
    expect(screen.getByText('PICK A GAME')).toBeTruthy(); // still on the picker
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(actions.startGameRound).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Go to Tasks' }));
    expect(onTabChange).toHaveBeenCalledWith('tasks');
  });

  it('a finished round gives the reward through the contract (completeActivity)', async () => {
    const { actions } = renderTab();
    open('catch the glow');
    await playGlowRound();
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
    expect(actions.completeActivity).toHaveBeenCalledWith('catch-the-glow');
  });

  it('after the last free round with no Glow: the result stays, Play again is hidden, the message + ← Games show', async () => {
    const { actions, onTabChange, rerender } = renderTab({ gameRoundsLeftToday: 1 });
    open('catch the glow');
    await playGlowRound();
    expect(actions.completeActivity).toHaveBeenCalledTimes(1);
    // the store now says 0 free rounds (the actions are mocked here, so pass it in)
    rerender(<GamesTab gameRoundsLeftToday={0} glow={0} actions={actions} onTabChange={onTabChange} />);
    expect(screen.getByText(/time's up/i)).toBeTruthy(); // the score is still shown
    expect(screen.getByRole('status', { name: OUT_OF_GLOW_TEXT })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Play again' })).toBeNull(); // can't be used, so not shown
    expect(screen.getByRole('button', { name: '← Games' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to Tasks' }));
    expect(onTabChange).toHaveBeenCalledWith('tasks');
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

  it('shares the daily rounds: at 0 free rounds and no Glow it can\'t be opened and nothing happens', async () => {
    const { actions } = renderTab({ gameRoundsLeftToday: 0, glow: 0 });
    open('cloud float');
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    await advance(FLOAT_ROUND_MS + 300);
    expect(screen.queryByLabelText(/cloud float: tap/i)).toBeNull();
    expect(actions.completeActivity).not.toHaveBeenCalled();
    expect(actions.startGameRound).not.toHaveBeenCalled();
  });

  it('Start pays for the round, and doesn\'t start if it can\'t be paid', () => {
    const { actions } = renderTab();
    actions.startGameRound.mockReturnValueOnce(false);
    open('cloud float');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.queryByLabelText(/cloud float: tap/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(actions.startGameRound).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText(/cloud float: tap/i)).toBeTruthy();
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

// @vitest-environment jsdom
// Reward celebration (components/RewardBurst.jsx), on its own and wired to usePet().

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import RewardBurst from '@/components/RewardBurst';
import Screen from '@/components/Screen';
import usePet from '@/lib/usePet';
import { resetStoreForTests } from '@/lib/petStore';

// The screen-reader message lives in an always-present status region.
const announced = () => screen.getByRole('status').textContent;
// The visual burst (confetti + toast) is hidden from screen readers.
const burst = (container) => container.querySelector('[aria-hidden="true"]');

describe('RewardBurst (props only)', () => {
  it('shows nothing when there is no reward (but keeps the empty status region)', () => {
    const { container } = render(<RewardBurst lastReward={null} />);
    expect(announced()).toBe('');
    expect(burst(container)).toBeNull();
  });

  it('shows nothing for an unknown bar', () => {
    const { container } = render(<RewardBurst lastReward={{ amount: 10, bar: 'mystery', at: 1 }} />);
    expect(announced()).toBe('');
    expect(burst(container)).toBeNull();
  });

  it('keeps the same status region between rewards, so screen readers hear each one', () => {
    const { rerender } = render(<RewardBurst lastReward={null} />);
    const region = screen.getByRole('status');
    rerender(<RewardBurst lastReward={{ amount: 10, bar: 'glow', at: 1 }} />);
    expect(screen.getByRole('status')).toBe(region);
    expect(region.textContent).toBe('+10 GLOW');
  });

  it('shows "+10 GLOW" for a glow reward and "+10 FRIEND" for friendship', () => {
    const { container, rerender } = render(<RewardBurst lastReward={{ amount: 10, bar: 'glow', at: 1 }} />);
    expect(announced()).toBe('+10 GLOW');
    expect(burst(container).textContent).toContain('+10 GLOW');
    rerender(<RewardBurst lastReward={{ amount: 10, bar: 'friendship', at: 2 }} />);
    expect(announced()).toBe('+10 FRIEND');
    expect(burst(container).textContent).toContain('+10 FRIEND');
  });

  it('starts a fresh burst (new element, so the animation replays) for each new reward', () => {
    const { container, rerender } = render(<RewardBurst lastReward={{ amount: 10, bar: 'glow', at: 1 }} />);
    const first = burst(container);
    rerender(<RewardBurst lastReward={{ amount: 10, bar: 'glow', at: 2 }} />);
    expect(burst(container)).not.toBe(first);
  });
});

describe('Screen shows the celebration over any tab', () => {
  it('celebrates on the Games tab too, and shows nothing without a reward', () => {
    const petState = { isLoaded: true, gameRoundsLeftToday: 3, glow: 50, lastReward: { amount: 10, bar: 'friendship', at: 5 } };
    const { rerender } = render(<Screen tab="games" onTabChange={() => {}} petState={petState} />);
    expect(announced()).toBe('+10 FRIEND');
    rerender(<Screen tab="games" onTabChange={() => {}} petState={{ ...petState, lastReward: null }} />);
    expect(announced()).toBe('');
  });
});

// The real thing: tick a task through usePet(), see the burst, then it goes away.
function Harness() {
  const pet = usePet();
  return (
    <>
      <button type="button" onClick={() => pet.actions.completeActivity(pet.parentTasks[0].id)}>
        done
      </button>
      <button type="button" onClick={() => pet.actions.approveTask(pet.parentTasks[0].id)}>
        approve
      </button>
      <RewardBurst lastReward={pet.lastReward} />
    </>
  );
}

describe('RewardBurst with usePet()', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 10, 0, 0));
    window.localStorage.clear();
    resetStoreForTests();
  });

  afterEach(() => {
    resetStoreForTests();
    vi.useRealTimers();
  });

  it('celebrates an approved task, hides after a couple of seconds, and never replays after a refresh', async () => {
    const { container, unmount } = render(<Harness />);
    expect(announced()).toBe('');

    act(() => screen.getByRole('button', { name: 'done' }).click());
    expect(announced()).toBe(''); // ticked: waiting for the parent, no celebration yet
    act(() => screen.getByRole('button', { name: 'approve' }).click());
    expect(announced()).toBe('+10 GLOW');
    expect(burst(container)).not.toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(announced()).toBe('');
    expect(burst(container)).toBeNull();

    // "Refresh": the reward is saved, but it's old, so no celebration.
    unmount();
    const again = render(<Harness />);
    expect(announced()).toBe('');
    expect(burst(again.container)).toBeNull();
  });
});

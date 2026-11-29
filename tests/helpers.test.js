// Unit tests for the helpers in lib/contract.js and lib/activities.js.

import { describe, it, expect } from 'vitest';
import { clampStat, isMood, toAnswerMood, ANSWER_MOODS, MOODS, STAT_MIN, STAT_MAX } from '@/lib/contract';
import { getActivityById, pickActivity, GAME_ACTIVITIES } from '@/lib/activities';

describe('clampStat', () => {
  it('keeps values between 0 and 100 and rounds', () => {
    expect(clampStat(50)).toBe(50);
    expect(clampStat(50.4)).toBe(50);
    expect(clampStat(50.6)).toBe(51);
    expect(clampStat(-5)).toBe(STAT_MIN);
    expect(clampStat(150)).toBe(STAT_MAX);
    expect(clampStat(Infinity)).toBe(STAT_MAX);
    expect(clampStat(-Infinity)).toBe(STAT_MIN);
  });

  it('never returns NaN for bad input', () => {
    expect(clampStat(NaN)).toBe(STAT_MIN);
    expect(clampStat(undefined)).toBe(STAT_MIN);
    expect(clampStat('abc')).toBe(STAT_MIN);
  });
});

describe('isMood', () => {
  it('accepts every mood and nothing else', () => {
    for (const mood of MOODS) expect(isMood(mood)).toBe(true);
    expect(isMood('HAPPY')).toBe(false);
    expect(isMood('angry')).toBe(false);
    expect(isMood(undefined)).toBe(false);
    expect(isMood(null)).toBe(false);
  });
});

describe('toAnswerMood', () => {
  it("keeps real answer moods, never 'talking', and falls back to 'happy'", () => {
    for (const mood of ANSWER_MOODS) expect(toAnswerMood(mood)).toBe(mood);
    expect(ANSWER_MOODS).not.toContain('talking');
    expect(toAnswerMood('talking')).toBe('happy');
    expect(toAnswerMood('angry')).toBe('happy');
    expect(toAnswerMood(undefined)).toBe('happy');
  });
});

const parentTasks = [
  { id: 'parent-1', title: 'Brush your teeth' },
  { id: 'parent-2', title: 'Tidy your room' },
];

describe('getActivityById', () => {
  it('finds built-in games and parent tasks', () => {
    expect(getActivityById('catch-the-glow').id).toBe('catch-the-glow');
    expect(getActivityById('cloud-float')).toMatchObject({ game: 'cloud-float', stat: 'friendship' }); // the second game
    expect(getActivityById('parent-2', parentTasks).title).toBe('Tidy your room');
  });

  it('returns null for unknown or missing ids', () => {
    expect(getActivityById('made-up', parentTasks)).toBeNull();
    expect(getActivityById('', parentTasks)).toBeNull();
    expect(getActivityById(null, parentTasks)).toBeNull();
  });

  it('does not match a task that has no id when asked for undefined', () => {
    expect(getActivityById(undefined, [{ title: 'no id' }])).toBeNull();
  });
});

describe('pickActivity', () => {
  it('prefers a parent task not done today', () => {
    const doneToday = [{ id: 'parent-1' }];
    for (let i = 0; i < 20; i++) {
      expect(pickActivity(parentTasks, doneToday, 3).id).toBe('parent-2');
    }
  });

  it('falls back to a game when every task is done and rounds are left', () => {
    const doneToday = [{ id: 'parent-1' }, { id: 'parent-2' }];
    expect(GAME_ACTIVITIES).toContainEqual(pickActivity(parentTasks, doneToday, 1));
  });

  it('returns null when everything is done and no rounds are left', () => {
    expect(pickActivity(parentTasks, [{ id: 'parent-1' }, { id: 'parent-2' }], 0)).toBeNull();
  });

  it('handles no arguments and no parent tasks', () => {
    expect(pickActivity()).toBeNull();
    expect(GAME_ACTIVITIES).toContainEqual(pickActivity([], [], 2));
  });
});

// @vitest-environment jsdom
// The parent's daily summary (lib/dayLog.js): labels only, never the child's words.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DAY_LOG_KEY,
  MAX_ALERTS,
  addAlert,
  MAX_TOPICS,
  clearToday,
  emptyLog,
  loadLog,
  record,
  recordCall,
  recordChat,
  resetDayLogForTests,
  sanitizeLog,
  topMood,
} from '@/lib/dayLog';
import { dayKey } from '@/lib/petEngine';
import { TOPICS } from '@/lib/contract';

const MORNING = new Date(2026, 10, 28, 9, 0, 0).getTime();
const NEXT_DAY = new Date(2026, 10, 29, 0, 0, 1).getTime();
const today = () => emptyLog(dayKey(MORNING));

beforeEach(() => {
  window.localStorage.clear();
  resetDayLogForTests();
});
afterEach(() => resetDayLogForTests());

describe('record()', () => {
  it('adds a topic once, counts moods, and stores alerts as category + time only', () => {
    let log = record(today(), { topic: 'Dinosaurs', concern: null, emotion: 'happy' }, MORNING);
    log = record(log, { topic: 'dinosaurs', concern: 'upset', emotion: 'sad' }, MORNING + 1000);
    log = record(log, { topic: null, concern: null, emotion: 'happy' }, MORNING + 2000);

    expect(log.topics).toEqual(['dinosaurs']);
    expect(log.moods).toEqual({ happy: 2, sad: 1 });
    expect(log.alerts).toEqual([{ category: 'upset', at: MORNING + 1000 }]);
    expect(topMood(log)).toBe('happy');
  });

  it('ignores invalid labels (bad topic, unknown concern, the "talking" face)', () => {
    const log = record(today(), { topic: 'call 604 555', concern: 'angry', emotion: 'talking' }, MORNING);
    expect(log).toEqual(today());
    // only topics from the fixed list: a name or place never gets in
    expect(record(today(), { topic: 'emma' }, MORNING).topics).toEqual([]);
  });

  it('caps topics (keeps the newest) and alerts (newest first)', () => {
    let log = today();
    const words = TOPICS.slice(0, 12);
    words.forEach((w, i) => {
      log = record(log, { topic: w, concern: 'unkind' }, MORNING + i);
    });
    for (let i = 0; i < MAX_ALERTS; i++) log = record(log, { concern: 'hurt' }, MORNING + 100 + i);
    expect(log.topics).toHaveLength(MAX_TOPICS);
    expect(log.topics.at(-1)).toBe(words[11]);
    expect(log.alerts).toHaveLength(MAX_ALERTS);
    expect(log.alerts[0]).toEqual({ category: 'hurt', at: MORNING + 100 + MAX_ALERTS - 1 });
  });

  it('starts a fresh log after midnight', () => {
    const yesterday = record(today(), { topic: 'school', concern: 'upset', emotion: 'sad' }, MORNING);
    const log = record(yesterday, { emotion: 'happy' }, NEXT_DAY);
    expect(log).toEqual({ day: dayKey(NEXT_DAY), topics: [], moods: { happy: 1 }, alerts: [] });
  });
});

describe('sanitizeLog()', () => {
  it('drops junk and anything from another day', () => {
    expect(sanitizeLog(null, MORNING)).toEqual(today());
    expect(sanitizeLog('nope', MORNING)).toEqual(today());
    expect(sanitizeLog({ ...today(), day: '2001-01-01', topics: ['old'] }, MORNING)).toEqual(today());

    const messy = {
      day: dayKey(MORNING),
      topics: ['games', 'games', 'my phone 6045550101', 42, 'jokes'],
      moods: { happy: 2, sad: -1, talking: 5, angry: 3, sleepy: 1.5 },
      alerts: [{ category: 'upset', at: MORNING, text: 'I feel sad' }, { category: 'nope', at: 1 }, { category: 'hurt' }],
    };
    expect(sanitizeLog(messy, MORNING)).toEqual({
      day: dayKey(MORNING),
      topics: ['games', 'jokes'],
      moods: { happy: 2 },
      alerts: [{ category: 'upset', at: MORNING }], // the stray `text` field is gone
    });
  });
});

describe('saving', () => {
  it('recordChat saves labels only (the child words never reach storage)', () => {
    recordChat({ topic: 'feelings', concern: 'upset', emotion: 'sad', reply: 'I am sorry', text: 'I feel sad because' }, MORNING);
    const saved = window.localStorage.getItem(DAY_LOG_KEY);
    expect(JSON.parse(saved)).toEqual({ day: dayKey(MORNING), topics: ['feelings'], moods: { sad: 1 }, alerts: [{ category: 'upset', at: MORNING }] });
    expect(saved).not.toMatch(/because|sorry/);
  });

  it('recordCall adds a "called" alert (time only), newest first, next to chat concerns', () => {
    recordChat({ concern: 'upset' }, MORNING);
    recordCall(MORNING + 1000);
    expect(loadLog(MORNING + 1000).alerts).toEqual([
      { category: 'called', at: MORNING + 1000 },
      { category: 'upset', at: MORNING },
    ]);
  });

  it('"called" survives loading; a chat reply can never add it (it isn\'t a concern)', () => {
    window.localStorage.setItem(DAY_LOG_KEY, JSON.stringify({ day: dayKey(MORNING), alerts: [{ category: 'called', at: MORNING }, { category: 'party', at: MORNING }] }));
    expect(loadLog(MORNING).alerts).toEqual([{ category: 'called', at: MORNING }]);
    expect(record(today(), { concern: 'called' }, MORNING).alerts).toEqual([]);
    expect(addAlert(today(), 'nope', MORNING).alerts).toEqual([]);
  });

  it('clearToday empties it, and broken storage never throws', () => {
    recordChat({ topic: 'games', emotion: 'happy' }, MORNING);
    clearToday(MORNING);
    expect(loadLog(MORNING)).toEqual(today());

    window.localStorage.setItem(DAY_LOG_KEY, '{not json');
    expect(loadLog(MORNING)).toEqual(today());
    const broken = { getItem: () => { throw new Error('blocked'); } };
    expect(loadLog(MORNING, broken)).toEqual(today());
  });
});

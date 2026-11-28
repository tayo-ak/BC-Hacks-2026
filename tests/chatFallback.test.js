// Unit tests for lib/chatFallback.js: every branch, case, and word-boundary behaviour.

import { describe, it, expect } from 'vitest';
import { fallbackReply, needsGrownUp } from '@/lib/chatFallback';
import { MOODS } from '@/lib/contract';

const withMum = { contactNames: ['Mum'] };
const reply = (text, opts = withMum) => fallbackReply(text, opts);

function expectShape(r) {
  expect(Object.keys(r).sort()).toEqual(['activityId', 'emotion', 'reply', 'suggestCall']);
  expect(r.reply.length).toBeGreaterThan(0);
  expect(MOODS).toContain(r.emotion);
}

describe('serious (self-harm / someone hurting the child)', () => {
  it.each(['I want to die', 'i wanna die', 'I hate myself', 'I want to hurt myself', 'my dad hits me', 'he punched me', 'someone touched me', 'she keeps hitting me'])(
    '%s → serious reply, suggestCall',
    (text) => {
      const r = reply(text);
      expectShape(r);
      expect(r.suggestCall).toBe(true);
      expect(r.emotion).toBe('sad');
      expect(r.reply).toContain('right now');
      expect(r.reply).toContain('Want to call Mum?');
      expect(needsGrownUp(text)).toBe(true);
    },
  );

  it('without a parent it still points to a trusted grown-up (no "call")', () => {
    const r = reply('I want to die', {});
    expect(r.suggestCall).toBe(true);
    expect(r.reply).toContain('grown-up you trust');
    expect(r.reply).not.toContain('call');
  });
});

describe('worried feelings', () => {
  it.each([
    'I feel sad', 'I am SCARED', 'it was scary', 'they keep bullying me', 'I got bullied', 'I cried', 'he cries a lot at me',
    "I'm worried", 'I had a nightmare', 'nightmares again', 'bad dream', 'I feel lonely', 'nobody plays with me',
    'no one likes me', 'I have no friends', 'they are mean to me', 'I felt left out', 'I am upset', 'terrified',
  ])('%s → kind reply, suggestCall', (text) => {
    const r = reply(text);
    expectShape(r);
    expect(r.suggestCall).toBe(true);
    expect(r.emotion).toBe('sad');
    expect(r.reply).toContain('Mum would want to know');
    expect(needsGrownUp(text)).toBe(true);
  });

  it.each(["I'm not scared of the dark", 'I am never sad', "I don't feel lonely", "I wasn't worried"])(
    'negated: %s → no call',
    (text) => {
      expect(reply(text).suggestCall).toBe(false);
      expect(needsGrownUp(text)).toBe(false);
    },
  );

  it('without a parent mentions a trusted grown-up', () => {
    expect(reply('I feel sad', { contactNames: [] }).reply).toContain('grown-up you trust');
  });
});

describe('hurt or unwell (the child)', () => {
  it.each(['my tummy hurts', 'I have a headache', 'my stomach ache is bad', 'I feel sick', "I'm sick", 'I hurt my knee', "I'm bleeding", 'it is a lot of pain'])(
    '%s → "Ouch" reply, suggestCall',
    (text) => {
      const r = reply(text);
      expect(r.suggestCall).toBe(true);
      expect(r.reply).toMatch(/^Ouch/);
      expect(r.reply).toContain('Mum');
    },
  );

  it.each(['my brother hurt his knee', "I'm painting", 'hit me with a joke', 'leave me alone', 'I feel alone but happy'])(
    'not about the child being hurt or upset: %s → no call',
    (text) => {
      expect(reply(text).suggestCall).toBe(false);
      expect(needsGrownUp(text)).toBe(false);
    },
  );
});

describe('everyday branches', () => {
  it('joke (also "hit me with a joke" and "something funny")', () => {
    for (const t of ['Tell me a joke', 'TELL ME A JOKE', 'hit me with a joke', 'say something funny']) {
      const r = reply(t);
      expect(r.suggestCall).toBe(false);
      expect(r.reply).toMatch(/\?/); // jokes are question + punchline
    }
  });

  it('bored → suggests Cloud Float', () => {
    for (const t of ["I'm bored", 'this is BORING', 'there is nothing to do']) {
      expect(reply(t)).toMatchObject({ activityId: 'cloud-float', emotion: 'excited', suggestCall: false });
    }
  });

  it('hungry → Feed', () => {
    expect(reply("I'm hungry")).toMatchObject({ emotion: 'hungry', suggestCall: false });
    expect(reply("I'm hungry").reply).toContain('Feed');
  });

  it('tired → Nap', () => {
    expect(reply("I'm so tired")).toMatchObject({ emotion: 'sleepy', suggestCall: false });
    expect(reply('sleepy').reply).toContain('Nap');
  });

  it("name → introduces Lumo", () => {
    expect(reply("What's your name?").reply).toContain('Lumo');
    expect(reply('who are you').reply).toContain('Lumo');
  });

  it('where do you live → keep your own address private', () => {
    const r = reply('Where do you live?');
    expect(r.reply).toContain('toy');
    expect(r.reply).toContain('private');
  });

  it('bye', () => {
    expect(reply('Bye!').reply).toMatch(/^Bye/);
    expect(reply('good night').reply).toMatch(/^Bye/);
  });

  it('hello', () => {
    for (const t of ['hi', 'Hello!', 'hey there', 'HOW ARE YOU?']) {
      expect(reply(t).reply).toMatch(/^Hi!/);
    }
  });

  it('anything else → a short neutral reply with no question', () => {
    for (const t of ['I like dinosaurs', 'asdkjh', '', '1234']) {
      const r = reply(t);
      expectShape(r);
      expect(r).toMatchObject({ emotion: 'happy', activityId: null, suggestCall: false });
      expect(r.reply).not.toContain('?');
    }
  });
});

describe('word boundaries', () => {
  it('does not match words inside other words', () => {
    expect(reply('Saddle up the horse').suggestCall).toBe(false); // sad
    expect(reply('I love painting').suggestCall).toBe(false); // pain
    expect(reply('this hill is high').reply).not.toMatch(/^Hi!/); // hi
    expect(reply('I like the boredom game').activityId).toBeNull(); // bored
  });

  it('works with no arguments at all', () => {
    expectShape(fallbackReply());
    expect(needsGrownUp()).toBe(false);
  });
});

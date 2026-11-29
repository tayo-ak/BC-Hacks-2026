// Unit tests for lib/chatFallback.js: every branch, case, and word-boundary behaviour.

import { describe, it, expect } from 'vitest';
import { SWEAR_REPLY, detectConcern, fallbackReply, hasPersonalInfo, hasSwearWord, needsGrownUp } from '@/lib/chatFallback';
import { CONCERNS, MOODS, toTopic } from '@/lib/contract';

const withMum = { contactNames: ['Mum'] };
const reply = (text, opts = withMum) => fallbackReply(text, opts);

function expectShape(r) {
  expect(Object.keys(r).sort()).toEqual(['activityId', 'concern', 'emotion', 'reply', 'suggestCall', 'topic']);
  expect(r.topic === null || toTopic(r.topic) === r.topic).toBe(true);
  expect(r.concern === null || CONCERNS.includes(r.concern)).toBe(true);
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

  it('bored → suggests Catch the Glow', () => {
    for (const t of ["I'm bored", 'this is BORING', 'there is nothing to do']) {
      expect(reply(t)).toMatchObject({ activityId: 'catch-the-glow', emotion: 'excited', suggestCall: false, topic: 'games' });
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

// --- labels for the parent's daily summary -----------------------------------------

describe('summary labels (topic + concern), never the child words', () => {
  it.each([
    ['I want to die', 'hurt'],
    ['my dad hits me', 'hurt'],
    ['I feel sad', 'upset'],
    ['they keep bullying me', 'upset'],
    ['my tummy hurts', 'hurt'],
    ['my number is 604 555 0101', 'personal-info'],
    ['email me at kid@example.com', 'personal-info'],
    ['I live at 12 Oak Street', 'personal-info'],
    ['my school is called Hillview', 'personal-info'],
    ['call me on +1 604 555 0101', 'personal-info'],
    ['you are so dumb', 'unkind'],
    ['you are stupid', 'unkind'],
    ['shut up', 'unkind'],
  ])('%s → concern %s', (text, concern) => {
    const r = reply(text);
    expectShape(r);
    expect(r.concern).toBe(concern);
    expect(detectConcern(text)).toBe(concern);
  });

  it.each([
    "I'm not scared", 'tell me a joke', "I'm bored", 'I like dinosaurs', 'hello', 'I hate homework', '10 - 12 in football',
    // common kid phrases that must NOT raise an alert (review findings)
    'I counted 1 2 3 4 5 6 7 8 9 10', 'i scored 100 200 300 points', 'I got 1000000000 points', 'my school is fun',
    'I live on a farm', 'the ugly duckling is my favourite', "I'm a loser at this game", 'my name is Emma',
  ])(
    '%s → no concern',
    (text) => {
      expect(reply(text).concern).toBeNull();
      expect(detectConcern(text)).toBeNull();
    },
  );

  it('gives short, general topics (never words from the message)', () => {
    expect(reply('tell me a joke').topic).toBe('jokes');
    expect(reply("I'm bored").topic).toBe('games');
    expect(reply("I'm hungry").topic).toBe('food');
    expect(reply("I'm tired").topic).toBe('sleep');
    expect(reply('I feel sad').topic).toBe('feelings');
    expect(reply('hello').topic).toBe('saying hi');
    expect(reply('I like dinosaurs').topic).toBeNull(); // unknown: no guessing
  });

  it('personal info: a gentle "keep it private" reply, no topic, and the info is not repeated', () => {
    const r = reply('my phone number is 6045550101');
    expect(r.topic).toBeNull();
    expect(r.reply).toMatch(/private/);
    expect(r.reply).not.toContain('604');
  });

  it('phone-shaped numbers only (counting and scores are fine)', () => {
    for (const t of ['6045550101', '604-555-0101', '(604) 555-0101', '+1 604 555 0101', 'kid@example.com']) expect(hasPersonalInfo(t)).toBe(true);
    for (const t of ['1 2 3 4 5 6 7 8 9 10', '100 200 300', 'I scored 1234 points', '2026-11-28', '[number hidden]']) expect(hasPersonalInfo(t)).toBe(false);
    expect(hasPersonalInfo()).toBe(false);
  });

  it('the most serious concern wins', () => {
    expect(detectConcern('I am scared and my number is 6045550101')).toBe('upset');
    expect(detectConcern('he hits me, he is stupid')).toBe('hurt');
    expect(detectConcern('my tummy hurts and I feel sad')).toBe('hurt'); // hurt outranks upset
  });

  it('a negated feeling does not hide a real one in the same sentence', () => {
    expect(detectConcern("I'm not sad but I'm scared")).toBe('upset');
    expect(detectConcern("i don't feel sad, i am so scared")).toBe('upset');
    expect(needsGrownUp("I'm not sad but I'm scared")).toBe(true);
    expect(detectConcern("I'm not sad")).toBeNull();
  });
});

// --- swear words: always the same gentle rule ----------------------------------------

describe('swear words', () => {
  it.each(['fuck', 'what the FUCK', 'fuuuck this', 'f**k', 'this is shit', 'sh!t', 'shitty game', 'you bitch', 'damn it', 'what the hell', 'wtf', 'asshole', 'crap'])(
    '%s → "That\'s not a good word", every time',
    (text) => {
      const r = reply(text);
      expectShape(r);
      expect(r.reply).toBe(SWEAR_REPLY);
      expect(r).toMatchObject({ concern: 'unkind', suggestCall: false, topic: null });
      expect(hasSwearWord(text)).toBe(true);
      expect(detectConcern(text)).toBe('unkind');
    },
  );

  it.each(['hello', 'my class is fun', 'I assume so', 'scrap paper', 'a shell on the beach', 'Scunthorpe', 'Dickens wrote books', 'pass the ball', 'Mississippi'])(
    '%s → not a swear word',
    (text) => {
      expect(hasSwearWord(text)).toBe(false);
      expect(reply(text).reply).not.toBe(SWEAR_REPLY);
    },
  );

  it('an upset or hurt child who swears gets kindness first, not a telling-off', () => {
    const sad = reply('I feel sad, everything is shit');
    expect(sad.reply).not.toBe(SWEAR_REPLY);
    expect(sad).toMatchObject({ concern: 'upset', suggestCall: true });
    const hurt = reply('damn my tummy hurts');
    expect(hurt.reply).not.toBe(SWEAR_REPLY);
    expect(hurt.concern).toBe('hurt');
  });
});

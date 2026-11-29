// @vitest-environment jsdom
// The demo-level parent PIN (lib/parentPin.js).

import { describe, it, expect, beforeEach } from 'vitest';
import { PIN_KEY, checkPin, forgetPin, hasPin, isValidPin, setPin } from '@/lib/parentPin';

beforeEach(() => window.localStorage.clear());

describe('parent PIN', () => {
  it('only accepts exactly 4 digits', () => {
    for (const ok of ['0000', '1234', '9876']) expect(isValidPin(ok)).toBe(true);
    for (const bad of ['123', '12345', 'abcd', '12 4', 1234, null, undefined]) expect(isValidPin(bad)).toBe(false);
  });

  it('set, then check the right and wrong PIN', async () => {
    expect(hasPin()).toBe(false);
    expect(await checkPin('1234')).toBe(false); // nothing saved yet
    expect(await setPin('1234')).toBe(true);
    expect(hasPin()).toBe(true);
    expect(await checkPin('1234')).toBe(true);
    expect(await checkPin('4321')).toBe(false);
    expect(await checkPin('12345')).toBe(false);
  });

  it('never saves the digits themselves', async () => {
    await setPin('2468');
    const saved = window.localStorage.getItem(PIN_KEY);
    expect(saved).toBeTruthy();
    expect(saved).not.toContain('2468');
  });

  it('refuses an invalid PIN, and forgetPin removes it', async () => {
    expect(await setPin('12')).toBe(false);
    expect(hasPin()).toBe(false);
    await setPin('1111');
    forgetPin();
    expect(hasPin()).toBe(false);
    expect(await checkPin('1111')).toBe(false);
  });

  it('broken storage never throws', async () => {
    const broken = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    expect(hasPin(broken)).toBe(false);
    expect(await setPin('1234', broken)).toBe(false);
    expect(await checkPin('1234', broken)).toBe(false);
    expect(() => forgetPin(broken)).not.toThrow();
  });
});

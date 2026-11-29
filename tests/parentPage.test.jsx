// @vitest-environment jsdom
// The /parent page (app/parent/): PIN flow, tasks, the daily summary, Forgot PIN.
// Uses the real pet store, day log and PIN (all in jsdom's localStorage).

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import ParentApp from '@/app/parent/ParentApp';
import { resetStoreForTests } from '@/lib/petStore';
import { STORAGE_KEY } from '@/lib/storage';
import { DAY_LOG_KEY, recordCall, recordChat, resetDayLogForTests } from '@/lib/dayLog';
import { hasPin, setPin } from '@/lib/parentPin';
import { GREETING, createPet } from '@/lib/petEngine';

beforeEach(() => {
  window.localStorage.clear();
  resetStoreForTests();
  resetDayLogForTests();
});
afterEach(() => {
  resetStoreForTests();
  resetDayLogForTests();
});

const typePin = async (pin) => {
  for (const d of pin) {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: d }));
    });
  }
};
const savedPet = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY));

async function openUnlocked() {
  await setPin('1234');
  render(<ParentApp />);
  await screen.findByText('Enter your PIN');
  await typePin('1234');
  await screen.findByRole('heading', { name: 'Lumo - Parents' });
}

describe('PIN', () => {
  it('first visit: choose a PIN, type it again, then the dashboard opens', async () => {
    render(<ParentApp />);
    await screen.findByText('Choose a 4-digit PIN');
    await typePin('1234');
    await screen.findByText('Type it again');
    await typePin('1234');
    expect(await screen.findByRole('heading', { name: 'Lumo - Parents' })).toBeTruthy();
    expect(hasPin()).toBe(true);
  });

  it("if the two PINs don't match, it starts again", async () => {
    render(<ParentApp />);
    await screen.findByText('Choose a 4-digit PIN');
    await typePin('1234');
    await screen.findByText('Type it again');
    await typePin('9999');
    expect(await screen.findByText("Those didn't match. Let's try again.")).toBeTruthy();
    expect(screen.getByText('Choose a 4-digit PIN')).toBeTruthy();
    expect(hasPin()).toBe(false);
  });

  it('a wrong PIN says "Try again"; the right one unlocks; Lock locks again', async () => {
    await setPin('1234');
    render(<ParentApp />);
    await screen.findByText('Enter your PIN');
    await typePin('9999');
    expect(await screen.findByText('Try again')).toBeTruthy();
    await typePin('1234');
    await screen.findByRole('heading', { name: 'Lumo - Parents' });
    fireEvent.click(screen.getByRole('button', { name: /Lock/ }));
    expect(await screen.findByText('Enter your PIN')).toBeTruthy();
  });

  it('Forgot PIN clears the PIN, tasks and summary, but keeps the Call contact', async () => {
    await setPin('1234');
    recordChat({ topic: 'games', concern: 'upset', emotion: 'happy' });
    render(<ParentApp />);
    await screen.findByText('Enter your PIN');
    expect(savedPet().parentTasks.length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Forgot PIN?' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Yes, reset' }));
    });

    expect(await screen.findByText('Choose a 4-digit PIN')).toBeTruthy();
    expect(hasPin()).toBe(false);
    expect(savedPet().parentTasks).toEqual([]);
    expect(savedPet().contacts).toHaveLength(1);
    expect(JSON.parse(window.localStorage.getItem(DAY_LOG_KEY))).toMatchObject({ topics: [], alerts: [] });
  });
});

describe('dashboard', () => {
  it('shows the tasks; add and remove them (saved for the kid device)', async () => {
    await openUnlocked();
    expect(screen.getByText('Brush your teeth')).toBeTruthy();
    expect(screen.getByText('0/3 done')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Add a task'), { target: { value: 'Feed the cat' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Feed the cat')).toBeTruthy();
    expect(savedPet().parentTasks.map((t) => t.title)).toContain('Feed the cat');

    fireEvent.click(screen.getByRole('button', { name: 'Remove Brush your teeth' }));
    await act(async () => {});
    expect(screen.queryByText('Brush your teeth')).toBeNull();
    expect(savedPet().parentTasks.map((t) => t.title)).not.toContain('Brush your teeth');
  });

  it('tasks the child ticked wait for approval: Approve gives Glow, Not done sends it back', async () => {
    // The kid device ticked the first two tasks (they wait for the parent).
    const pet = createPet(Date.now());
    const [a, b] = pet.parentTasks;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...pet, pendingToday: [{ id: a.id, at: Date.now() }, { id: b.id, at: Date.now() }] }));
    await openUnlocked();
    expect(screen.getByText('0/3 done')).toBeTruthy();
    expect(screen.getByText(/· 2 waiting/)).toBeTruthy();
    expect(screen.getAllByText('⏳ Waiting')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: `Approve ${a.title}` }));
    await act(async () => {});
    expect(screen.getByText(/✓ Done/)).toBeTruthy();
    expect(savedPet().glow).toBe(pet.glow + a.reward);
    expect(savedPet().doneToday.map((d) => d.id)).toEqual([a.id]);

    fireEvent.click(screen.getByRole('button', { name: `${b.title}: not done` }));
    await act(async () => {});
    expect(screen.queryByText('⏳ Waiting')).toBeNull();
    expect(savedPet().pendingToday).toEqual([]);
    expect(savedPet().lastRejected).toMatchObject({ id: b.id, title: b.title });
    expect(savedPet().glow).toBe(pet.glow + a.reward); // no Glow for "Not done"
  });

  it('one-tap ideas add a task', async () => {
    await openUnlocked();
    fireEvent.click(screen.getByRole('button', { name: '+ Tidy your room' }));
    expect(await screen.findByText('Tidy your room')).toBeTruthy();
  });

  it('the summary shows topics, mood and alerts (category + time), and never the chat', async () => {
    recordChat({ topic: 'feelings', concern: 'upset', emotion: 'sad' });
    recordChat({ topic: 'jokes', concern: null, emotion: 'sad' });
    await openUnlocked();

    expect(screen.getByText(/Upset or scared/)).toBeTruthy();
    expect(screen.getByText('feelings')).toBeTruthy();
    expect(screen.getByText('jokes')).toBeTruthy();
    expect(screen.getByText(/Mostly a bit sad/)).toBeTruthy();
    expect(screen.getByText(/Summaries only/)).toBeTruthy();
    // The chat (here: Lumo's greeting) is never shown.
    expect(document.body.textContent).not.toContain(GREETING);
  });

  it('a call from the child shows as a "Called you" alert with the time', async () => {
    recordCall();
    await openUnlocked();
    expect(screen.getByText(/📞 Called you/)).toBeTruthy();
  });

  it('Clear today empties the summary', async () => {
    recordChat({ topic: 'games', concern: 'unkind', emotion: 'happy' });
    await openUnlocked();
    expect(screen.getByText(/Unkind words/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: "Clear today's summary" }));
    expect(await screen.findByText('No alerts today 💛')).toBeTruthy();
    expect(screen.queryByText('games')).toBeNull();
  });
});

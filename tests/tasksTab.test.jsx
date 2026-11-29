// @vitest-environment jsdom
// Tasks tab (components/tabs/TasksTab.jsx): the checklist of parent tasks.

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TasksTab from '@/components/tabs/TasksTab';

const task = (id, title) => ({ id, emoji: '⭐', title, steps: [], reward: 10, stat: 'glow', source: 'parent' });
const TASKS = [task('t1', 'Brush your teeth'), task('t2', 'Pack your backpack'), task('t3', 'Read for 10 minutes')];
const done = (...ids) => ids.map((id) => ({ id, emoji: '⭐', title: id, at: 1 }));

const renderTab = (props = {}) => {
  const actions = { completeActivity: vi.fn() };
  render(<TasksTab parentTasks={TASKS} doneToday={[]} actions={actions} {...props} />);
  return actions;
};
const row = (title) => screen.getByRole('button', { name: new RegExp(title, 'i') });

describe('TasksTab', () => {
  it("shows every task from the grown-up, and 0/3 done to start", () => {
    renderTab();
    expect(screen.getByText('TODAY')).toBeTruthy();
    expect(screen.getByText(/0\/3 done/i)).toBeTruthy();
    for (const t of TASKS) expect(row(t.title)).toBeTruthy();
    expect(screen.getByText("LET'S START!")).toBeTruthy();
  });

  it('counts done tasks from doneToday', () => {
    renderTab({ doneToday: done('t2') });
    expect(screen.getByText(/1\/3 done/i)).toBeTruthy();
    expect(screen.getByText('NICE! KEEP GOING')).toBeTruthy();
  });

  it('ignores doneToday entries that are not parent tasks (e.g. a game)', () => {
    renderTab({ doneToday: done('cloud-float', 't1') });
    expect(screen.getByText(/1\/3 done/i)).toBeTruthy();
  });

  it('tapping an unticked task calls completeActivity with its id', () => {
    const actions = renderTab();
    fireEvent.click(row('Pack your backpack'));
    expect(actions.completeActivity).toHaveBeenCalledWith('t2');
  });

  it('a done task is ticked, crossed out, says "done", and cannot be completed again', () => {
    const actions = renderTab({ doneToday: done('t1') });
    const button = row('Brush your teeth');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false); // still reachable by keyboard, so it's read out as "done"
    expect(button.querySelector('s')?.textContent).toBe('Brush your teeth');
    expect(button.textContent).toMatch(/done/i);
    fireEvent.click(button);
    expect(actions.completeActivity).not.toHaveBeenCalled();
    // Unticked tasks are not crossed out
    expect(row('Pack your backpack').querySelector('s')).toBeNull();
    expect(row('Pack your backpack').getAttribute('aria-pressed')).toBe('false');
  });

  it('a ticked task WAITS for the grown-up: hourglass, a note, and it can\'t be sent twice', () => {
    const actions = renderTab({ pendingToday: [{ id: 't1', at: 1 }] });
    const r = row('Brush your teeth');
    expect(r.textContent).toContain('⏳');
    expect(r.textContent).toContain('Waiting for your grown-up');
    expect(r.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(r);
    expect(actions.completeActivity).not.toHaveBeenCalled();
    expect(screen.getByText(/0\/3 done/i)).toBeTruthy(); // not done until approved
    expect(screen.getByText(/· 1 ⏳/)).toBeTruthy();
  });

  it('"Not done" from the grown-up: a kind note, and the task can be ticked again', () => {
    const actions = renderTab({ lastRejected: { id: 't3', title: 'Read for 10 minutes', at: 1 } });
    expect(screen.getByRole('status').textContent).toBe('Your grown-up says "Read for 10 minutes" isn\'t done yet. You can try again! 💪');
    fireEvent.click(row('Read for 10 minutes'));
    expect(actions.completeActivity).toHaveBeenCalledWith('t3');
  });

  it('cheers when everything is done', () => {
    renderTab({ doneToday: done('t1', 't2', 't3') });
    expect(screen.getByText(/3\/3 done/i)).toBeTruthy();
    expect(screen.getByText(/ALL DONE!/)).toBeTruthy();
  });

  it('shows a friendly message when there are no tasks', () => {
    renderTab({ parentTasks: [] });
    expect(screen.getByText('No tasks today. Ask a grown-up to add some!')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

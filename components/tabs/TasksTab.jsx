'use client';

// The Tasks tab: today's tasks from the grown-up. Ticking one sends it to the grown-up:
// it WAITS (no Glow yet) until they approve it on /parent (+Glow and a celebration).
// If they say "Not done", it goes back to "to do" and a kind note says so.
// Each row: to do (tap to send) · waiting (⏳) · done (ticked, crossed out).

import { TASK_REJECTED_TEXT } from '@/lib/contract';
import PixelPet from './pet/PixelPet';
import styles from './TasksTab.module.css';

function encouragement(done, total) {
  if (done === 0) return "LET'S START!";
  if (done === total) return 'ALL DONE! ✨';
  return 'NICE! KEEP GOING';
}

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 */
export default function TasksTab({ parentTasks = [], doneToday = [], pendingToday = [], lastRejected = null, actions }) {
  const doneIds = new Set(doneToday.map((d) => d.id));
  const waitingIds = new Set(pendingToday.map((p) => p.id));
  const total = parentTasks.length;
  const done = parentTasks.filter((t) => doneIds.has(t.id)).length;
  const waiting = parentTasks.filter((t) => waitingIds.has(t.id) && !doneIds.has(t.id)).length;

  if (total === 0) {
    return (
      <div className={styles.tasksTab}>
        <div className={styles.header}>
          <span>TODAY</span>
        </div>
        <p className={styles.empty}>No tasks today. Ask a grown-up to add some!</p>
        <div className={styles.footer}>
          <span />
          <div className={styles.petCorner}>
            <PixelPet />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.tasksTab}>
      <div className={styles.header}>
        <span>TODAY</span>
        <span>
          {done}/{total} DONE
          {waiting > 0 && (
            <>
              <span aria-hidden="true"> · {waiting} ⏳</span>
              <span className={styles.srOnly}>, {waiting} waiting</span>
            </>
          )}
        </span>
      </div>

      <div className={styles.middle}>
        {/* The grown-up said "Not done": kind, no blame. Above the list so it's always in view,
            and always on the page (empty when there's nothing to say) so screen readers
            announce it when the words appear. Goes when the child ticks a task again. */}
        <p className={lastRejected ? styles.rejected : styles.rejectedEmpty} role="status">
          {lastRejected ? TASK_REJECTED_TEXT(lastRejected.title) : ''}
        </p>
        <div className={styles.listWrap}>
          <ul className={styles.list}>
            {parentTasks.map((task) => {
              const isDone = doneIds.has(task.id);
              const isWaiting = !isDone && waitingIds.has(task.id);
              return (
                <li key={task.id}>
                  <button
                    type="button"
                    className={`${styles.row} ${isDone ? styles.done : ''} ${isWaiting ? styles.waiting : ''}`}
                    aria-pressed={isDone || isWaiting}
                    // aria-disabled (not disabled) keeps done / waiting rows reachable by
                    // keyboard, so they're still read out.
                    aria-disabled={isDone || isWaiting}
                    onClick={() => {
                      if (!isDone && !isWaiting) actions?.completeActivity(task.id);
                    }}
                  >
                    <span className={styles.box} aria-hidden="true">
                      {isDone && (
                        <svg className={styles.tick} viewBox="0 0 10 10">
                          <path d="M1.5 5.5 4 8l4.5-6" />
                        </svg>
                      )}
                      {isWaiting && <span className={styles.hourglass}>⏳</span>}
                    </span>
                    <span className={styles.titleWrap}>
                      {isDone ? <s className={styles.title}>{task.title}</s> : <span className={styles.title}>{task.title}</span>}
                      {isWaiting && <span className={styles.waitingNote}>Waiting for your grown-up</span>}
                    </span>
                    {isDone && <span className={styles.srOnly}>, done</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className={styles.footer}>
        <span className={styles.cheer}>{encouragement(done, total)}</span>
        <div className={styles.petCorner}>
          <PixelPet />
        </div>
      </div>
    </div>
  );
}

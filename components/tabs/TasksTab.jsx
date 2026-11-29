'use client';

// The Tasks tab: today's tasks from the grown-up. Ticking one ("I did it!") gives
// Glow once per day (honour system: a done task can't be un-ticked).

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
export default function TasksTab({ parentTasks = [], doneToday = [], actions }) {
  const doneIds = new Set(doneToday.map((d) => d.id));
  const total = parentTasks.length;
  const done = parentTasks.filter((t) => doneIds.has(t.id)).length;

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
        </span>
      </div>

      <div className={styles.listWrap}>
        <ul className={styles.list}>
          {parentTasks.map((task) => {
            const isDone = doneIds.has(task.id);
            return (
              <li key={task.id}>
                <button
                  type="button"
                  className={`${styles.row} ${isDone ? styles.done : ''}`}
                  aria-pressed={isDone}
                  // aria-disabled (not disabled) keeps done rows reachable by keyboard,
                  // so they're still read out as "done".
                  aria-disabled={isDone}
                  onClick={() => {
                    if (!isDone) actions?.completeActivity(task.id);
                  }}
                >
                  <span className={styles.box} aria-hidden="true">
                    {isDone && (
                      <svg className={styles.tick} viewBox="0 0 10 10">
                        <path d="M1.5 5.5 4 8l4.5-6" />
                      </svg>
                    )}
                  </span>
                  {isDone ? <s className={styles.title}>{task.title}</s> : <span className={styles.title}>{task.title}</span>}
                  {isDone && <span className={styles.srOnly}>, done</span>}
                </button>
              </li>
            );
          })}
        </ul>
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

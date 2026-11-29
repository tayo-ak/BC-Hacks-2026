'use client';

// The grown-up dashboard: today's tasks (add / remove, approve what the child ticked)
// and a short, private summary of the day. It never shows anything the child typed or said.

import { useState } from 'react';
import { ALERT_LABELS, PARENT_TASKS_MAX, TASK_TITLE_MAX } from '@/lib/contract';
import { PARENT_TASK_IDEAS } from '@/lib/activities';
import { clearToday, topMood } from '@/lib/dayLog';
import styles from './parent.module.css';

const time = (at) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const MOOD_WORDS = { happy: 'happy 😊', excited: 'excited ✨', sad: 'a bit sad 💧', sleepy: 'sleepy 💤', hungry: 'hungry 🍎' };

function TasksCard({ parentTasks, doneToday, pendingToday = [], actions }) {
  const [title, setTitle] = useState('');
  const doneAt = new Map(doneToday.map((d) => [d.id, d.at]));
  const waitingIds = new Set(pendingToday.map((p) => p.id));
  const waitingCount = parentTasks.filter((t) => waitingIds.has(t.id) && !doneAt.has(t.id)).length;
  const full = parentTasks.length >= PARENT_TASKS_MAX;
  const ideas = PARENT_TASK_IDEAS.filter((idea) => !parentTasks.some((t) => t.title.toLowerCase() === idea.toLowerCase()));
  const doneCount = parentTasks.filter((t) => doneAt.has(t.id)).length;

  const add = (e) => {
    e.preventDefault();
    if (!title.trim() || full) return;
    actions.addParentTask(title);
    setTitle('');
  };

  return (
    <section className={styles.card} aria-labelledby="tasks-title">
      <div className={styles.cardHead}>
        <h2 id="tasks-title">Tasks for today</h2>
        {parentTasks.length > 0 && (
          <span className={styles.count}>
            {doneCount}/{parentTasks.length} done
            {waitingCount > 0 && <strong className={styles.waitingCount}> · {waitingCount} waiting</strong>}
          </span>
        )}
      </div>

      {parentTasks.length === 0 ? (
        <p className={styles.empty}>No tasks yet. Add one below, and it appears on Lumo straight away.</p>
      ) : (
        <ul className={styles.list}>
          {parentTasks.map((task) => {
            const isDone = doneAt.has(task.id);
            const isWaiting = !isDone && waitingIds.has(task.id);
            return (
              <li key={task.id} className={`${styles.taskRow} ${isWaiting ? styles.taskWaiting : ''}`}>
                <span className={styles.taskTitle}>{task.title}</span>
                <span className={isDone ? styles.statusDone : isWaiting ? styles.statusWaiting : styles.statusTodo}>
                  {isDone ? `✓ Done ${time(doneAt.get(task.id))}` : isWaiting ? '⏳ Waiting' : 'Not yet'}
                </span>
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => actions.removeParentTask(task.id)}
                  aria-label={`Remove ${task.title}`}
                >
                  ✕
                </button>
                {/* The child says it's done: check, then approve (+Glow) or send it back */}
                {isWaiting && (
                  <span className={styles.approveRow}>
                    <button
                      type="button"
                      className={`${styles.plainButton} ${styles.mainButton}`}
                      onClick={() => actions.approveTask(task.id)}
                      aria-label={`Approve ${task.title}`}
                    >
                      ✓ Approve
                    </button>
                    <button
                      type="button"
                      className={styles.plainButton}
                      onClick={() => actions.rejectTask(task.id)}
                      aria-label={`${task.title}: not done`}
                    >
                      Not done
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form className={styles.addForm} onSubmit={add}>
        <label htmlFor="new-task" className={styles.label}>
          Add a task
        </label>
        <div className={styles.row}>
          <input
            id="new-task"
            className={styles.input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={TASK_TITLE_MAX}
            placeholder="e.g. Feed the cat"
            disabled={full}
            autoComplete="off"
          />
          <button type="submit" className={`${styles.primaryButton} ${styles.mainButton}`} disabled={full || !title.trim()}>
            Add
          </button>
        </div>
        {full && <p className={styles.hint}>That&apos;s the most for one day ({PARENT_TASKS_MAX}). Remove one to add another.</p>}
      </form>

      {!full && ideas.length > 0 && (
        <div className={styles.ideas} role="group" aria-label="Quick ideas">
          {ideas.map((idea) => (
            <button key={idea} type="button" className={styles.chipButton} onClick={() => actions.addParentTask(idea)}>
              + {idea}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function TodayCard({ doneToday, log }) {
  const mood = topMood(log);

  return (
    <section className={styles.card} aria-labelledby="today-title">
      <div className={styles.cardHead}>
        <h2 id="today-title">Today</h2>
      </div>

      <h3 className={styles.subhead}>Alerts</h3>
      {log.alerts.length === 0 ? (
        <p className={styles.empty}>No alerts today 💛</p>
      ) : (
        <ul className={styles.list}>
          {log.alerts.map((a, i) => (
            <li key={`${a.at}-${i}`} className={styles.alert}>
              <span className={styles.alertLabel}>
                {a.category === 'called' ? '📞' : '⚠'} {ALERT_LABELS[a.category]}
              </span>
              <span className={styles.alertTime}>{time(a.at)}</span>
            </li>
          ))}
        </ul>
      )}

      <h3 className={styles.subhead}>Done today</h3>
      {doneToday.length === 0 ? (
        <p className={styles.empty}>Nothing done yet.</p>
      ) : (
        <ul className={styles.list}>
          {doneToday.map((d) => (
            <li key={`${d.id}-${d.at}`} className={styles.doneRow}>
              <span>
                {d.emoji} {d.title}
              </span>
              <span className={styles.alertTime}>{time(d.at)}</span>
            </li>
          ))}
        </ul>
      )}

      <h3 className={styles.subhead}>Talked about</h3>
      {log.topics.length === 0 ? (
        <p className={styles.empty}>No chats yet.</p>
      ) : (
        <ul className={styles.chips}>
          {log.topics.map((t) => (
            <li key={t} className={styles.chip}>
              {t}
            </li>
          ))}
        </ul>
      )}

      <h3 className={styles.subhead}>Lumo&apos;s mood in chats</h3>
      <p className={styles.empty}>{mood ? `Mostly ${MOOD_WORDS[mood] ?? mood}` : 'No chats yet.'}</p>

      <p className={styles.privacy}>Summaries only. The parent page never shows or sends you the chat.</p>

      <button type="button" className={`${styles.plainButton} ${styles.mainButton}`} onClick={() => clearToday()}>
        Clear today&apos;s summary
      </button>
    </section>
  );
}

export default function Dashboard({ petState, log, onLock }) {
  const { parentTasks, doneToday, actions } = petState;

  return (
    <div className={styles.dashboard}>
      <header className={styles.header}>
        <h1>Lumo - Parents</h1>
        <button type="button" className={`${styles.lockButton} ${styles.mainButton}`} onClick={onLock}>
          🔒 Lock
        </button>
      </header>
      <TasksCard parentTasks={parentTasks} doneToday={doneToday} pendingToday={petState.pendingToday} actions={actions} />
      <TodayCard doneToday={doneToday} log={log} />
    </div>
  );
}

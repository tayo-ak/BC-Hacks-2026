'use client';

import PetTab from './tabs/PetTab';
import TasksTab from './tabs/TasksTab';
import GamesTab from './tabs/GamesTab';
import ChatTab from './tabs/ChatTab';
import RewardBurst from './RewardBurst';
import styles from './Screen.module.css';

export const TABS = [
  { id: 'pet', label: 'Pet', Component: PetTab },
  { id: 'tasks', label: 'Tasks', Component: TasksTab },
  { id: 'games', label: 'Games', Component: GamesTab },
  { id: 'chat', label: 'Chat', Component: ChatTab },
];

// petState: everything usePet() returns (see lib/contract.js), passed to every tab.
export default function Screen({ tab, onTabChange, petState }) {
  if (!petState?.isLoaded) {
    return (
      <div className={styles.loading} role="status">
        <span className={styles.loadingText}>
          Loading<span className={styles.dots} aria-hidden="true" />
        </span>
      </div>
    );
  }

  const Active = (TABS.find((t) => t.id === tab) ?? TABS[0]).Component;

  return (
    <div className={styles.screen}>
      <nav className={styles.tabs} role="tablist" aria-label="Screens">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            className={`${styles.tab} ${t.id === tab ? styles.active : ''}`}
            onClick={() => onTabChange(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className={styles.content} role="tabpanel">
        {/* onTabChange: so a tab can send the child elsewhere (e.g. "Go to Tasks" when out of Glow) */}
        <Active {...petState} onTabChange={onTabChange} />
        {/* Over every tab, so rewards from Tasks and games both celebrate */}
        <RewardBurst lastReward={petState.lastReward} />
      </div>
    </div>
  );
}

'use client';

import { PET_NAME } from '@/lib/contract';
import PetTab from './tabs/PetTab';
import ChatTab from './tabs/ChatTab';
import ActivitiesTab from './tabs/ActivitiesTab';
import styles from './Screen.module.css';

export const TABS = [
  { id: 'pet', label: 'Pet', Component: PetTab },
  { id: 'chat', label: 'Chat', Component: ChatTab },
  { id: 'activities', label: 'Activities', Component: ActivitiesTab },
];

// petState: everything usePet() returns (see lib/contract.js), passed to every tab.
export default function Screen({ tab, onTabChange, bHolding = false, petState }) {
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
      <header className={styles.header}>{PET_NAME}</header>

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
        <Active {...petState} bHolding={bHolding} />
      </div>
    </div>
  );
}

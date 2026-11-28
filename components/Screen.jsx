'use client';

import { PET_NAME } from '@/lib/pet';
import PetTab from './tabs/PetTab';
import ChatTab from './tabs/ChatTab';
import ActivitiesTab from './tabs/ActivitiesTab';
import styles from './Screen.module.css';

export const TABS = [
  { id: 'pet', label: 'Pet', Component: PetTab },
  { id: 'chat', label: 'Chat', Component: ChatTab },
  { id: 'activities', label: 'Activities', Component: ActivitiesTab },
];

export default function Screen({ tab, onTabChange, bHolding = false }) {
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
        <Active bHolding={bHolding} />
      </div>
    </div>
  );
}

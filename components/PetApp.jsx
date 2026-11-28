'use client';

import { useState } from 'react';
import Device from './Device';
import Screen, { TABS } from './Screen';

export default function PetApp() {
  const [tab, setTab] = useState(TABS[0].id);

  const step = (dir) => {
    const i = TABS.findIndex((t) => t.id === tab);
    setTab(TABS[(i + dir + TABS.length) % TABS.length].id);
  };

  return (
    <Device onA={() => step(-1)} onB={() => {}} onC={() => step(1)}>
      <Screen tab={tab} onTabChange={setTab} />
    </Device>
  );
}

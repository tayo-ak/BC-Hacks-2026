'use client';

import { useState } from 'react';
import Device from './Device';
import Screen, { TABS } from './Screen';

// Temporary until the usePet hook provides actions.sleep().
function handleSleep() {
  console.log('Pet is sleeping!');
}

export default function PetApp() {
  const [tab, setTab] = useState(TABS[0].id);
  const [bHolding, setBHolding] = useState(false); // physical B is being held

  const step = (dir) => {
    const i = TABS.findIndex((t) => t.id === tab);
    setTab(TABS[(i + dir + TABS.length) % TABS.length].id);
  };

  return (
    <Device
      onA={() => step(-1)}
      onB={() => {}}
      onBHold={handleSleep}
      onBHoldChange={setBHolding}
      onC={() => step(1)}
    >
      <Screen tab={tab} onTabChange={setTab} bHolding={bHolding} />
    </Device>
  );
}

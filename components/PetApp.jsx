'use client';

import { useState } from 'react';
import usePet from '@/lib/usePet';
import Device from './Device';
import Screen, { TABS } from './Screen';

export default function PetApp() {
  const petState = usePet(); // the only usePet() call; passed down from here
  const { isLoaded, cooldowns, actions } = petState;

  const [tab, setTab] = useState(TABS[0].id);
  const [bHolding, setBHolding] = useState(false); // physical B is being held

  const step = (dir) => {
    const i = TABS.findIndex((t) => t.id === tab);
    setTab(TABS[(i + dir + TABS.length) % TABS.length].id);
  };

  // B does different things per tab. Pet tab: hold B = sleep (not while loading or
  // cooling down). Chat tab: hold B = talk (coming next). No onBHold = the hold,
  // and its ring, never starts.
  const canSleep = tab === 'pet' && isLoaded && !cooldowns.sleep;

  return (
    <Device
      onA={() => step(-1)}
      onB={() => {}}
      onBHold={canSleep ? actions.sleep : undefined}
      onBHoldChange={setBHolding}
      onC={() => step(1)}
    >
      <Screen tab={tab} onTabChange={setTab} bHolding={bHolding} petState={petState} />
    </Device>
  );
}

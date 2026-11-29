'use client';

import { useState } from 'react';
import usePet from '@/lib/usePet';
import Device from './Device';
import Screen, { TABS } from './Screen';

export default function PetApp() {
  const petState = usePet(); // the only usePet() call; passed down from here
  const { isLoaded, cooldowns, actions } = petState;

  const [tab, setTab] = useState(TABS[0].id);

  // Physical buttons are always Feed / Nap / Play. Greyed out while loading
  // or while that action is resting (cooldown).
  const resting = {
    feed: !isLoaded || cooldowns.feed,
    nap: !isLoaded || cooldowns.sleep,
    play: !isLoaded || cooldowns.play,
  };

  return (
    <Device onFeed={actions.feed} onNap={actions.sleep} onPlay={actions.play} onLogoHold={actions.reset} resting={resting}>
      <Screen tab={tab} onTabChange={setTab} petState={petState} />
    </Device>
  );
}

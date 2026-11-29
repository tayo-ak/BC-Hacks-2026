'use client';

// The Games tab: Catch the Glow. A finished round gives Friendship through the
// contract (actions.completeActivity), which also triggers the reward celebration.
// Rounds per day are limited (gameRoundsLeftToday); the best score is kept in this browser.

import { useState } from 'react';
import CatchTheGlow from '@/components/games/CatchTheGlow';

const GAME_ID = 'catch-the-glow';
export const BEST_KEY = 'aiPet:best:catch-the-glow';

function loadBest() {
  try {
    const n = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(n) {
  try {
    window.localStorage.setItem(BEST_KEY, String(n));
  } catch {
    // ignore: storage blocked or full
  }
}

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * (Only rendered on the client after the pet has loaded, so reading localStorage here is safe.)
 */
export default function GamesTab({ gameRoundsLeftToday = 0, actions }) {
  const [best, setBest] = useState(loadBest);
  const canPlay = gameRoundsLeftToday > 0;
  const note = canPlay
    ? `${gameRoundsLeftToday} ${gameRoundsLeftToday === 1 ? 'round' : 'rounds'} left today`
    : 'Lumo needs a rest! Try a task instead';

  const onFinish = (score) => {
    actions?.completeActivity(GAME_ID);
    if (score > best) {
      setBest(score);
      saveBest(score);
    }
  };

  return <CatchTheGlow onFinish={onFinish} best={best} canPlay={canPlay} note={note} />;
}

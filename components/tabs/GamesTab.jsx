'use client';

// The Games tab: pick a game (Catch the Glow or Cloud Float), then play it.
// A finished round gives Friendship through the contract (actions.completeActivity),
// which also triggers the reward celebration. Rounds per day are SHARED between the
// games (gameRoundsLeftToday); each game keeps its own best score in this browser.

import { useState } from 'react';
import CatchTheGlow from '@/components/games/CatchTheGlow';
import CloudFloat from '@/components/games/CloudFloat';
import styles from './GamesTab.module.css';

export const GAMES = [
  { id: 'catch-the-glow', title: 'Catch the Glow', emoji: '✨', blurb: 'Tap the light!', Component: CatchTheGlow },
  { id: 'cloud-float', title: 'Cloud Float', emoji: '☁️', blurb: 'Float through the clouds!', Component: CloudFloat },
];

export const bestKey = (id) => `aiPet:best:${id}`;
export const BEST_KEY = bestKey('catch-the-glow'); // (kept: the first game's key)

function loadBest(id) {
  try {
    const n = Number(window.localStorage.getItem(bestKey(id)));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(id, n) {
  try {
    window.localStorage.setItem(bestKey(id), String(n));
  } catch {
    // ignore: storage blocked or full
  }
}

const loadAllBests = () => Object.fromEntries(GAMES.map((g) => [g.id, loadBest(g.id)]));

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * (Only rendered on the client after the pet has loaded, so reading localStorage here is safe.)
 */
export default function GamesTab({ gameRoundsLeftToday = 0, actions }) {
  const [openId, setOpenId] = useState(null); // null = the picker
  const [bests, setBests] = useState(loadAllBests);
  const canPlay = gameRoundsLeftToday > 0;
  const note = canPlay
    ? `${gameRoundsLeftToday} ${gameRoundsLeftToday === 1 ? 'round' : 'rounds'} left today`
    : 'Lumo needs a rest! Try a task instead';

  const game = GAMES.find((g) => g.id === openId);

  if (game) {
    const onFinish = (score) => {
      actions?.completeActivity(game.id);
      if (score > bests[game.id]) {
        setBests((b) => ({ ...b, [game.id]: score }));
        saveBest(game.id, score);
      }
    };
    const Game = game.Component;
    return (
      <Game key={game.id} onFinish={onFinish} best={bests[game.id]} canPlay={canPlay} note={note} onBack={() => setOpenId(null)} />
    );
  }

  return (
    <div className={styles.picker}>
      <p className={styles.heading}>PICK A GAME</p>
      <ul className={styles.cards}>
        {GAMES.map((g) => (
          <li key={g.id}>
            <button type="button" className={styles.card} onClick={() => setOpenId(g.id)}>
              <span className={styles.emoji} aria-hidden="true">
                {g.emoji}
              </span>
              <span className={styles.title}>{g.title}</span>
              <span className={styles.blurb}>{g.blurb}</span>
              <span className={styles.best}>Best: {bests[g.id]}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.note}>{note}</p>
    </div>
  );
}

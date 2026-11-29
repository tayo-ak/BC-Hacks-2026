'use client';

// The Games tab: pick a game (Catch the Glow or Cloud Float), then play it.
// Start pays for the round (actions.startGameRound: one of today's free rounds, shared
// between the games, else GLOW.gameRoundCost Glow). A finished round gives Friendship
// through the contract (actions.completeActivity), which also triggers the reward
// celebration. Each game keeps its own best score in this browser.

import { useState } from 'react';
import { GLOW } from '@/lib/contract';
import OutOfGlow from '@/components/OutOfGlow';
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
/** The small line under Start: free rounds left, the price of an extra round, or "out of Glow". */
function roundsNote(freeLeft, glow, onTabChange) {
  if (freeLeft > 0) return `${freeLeft} free ${freeLeft === 1 ? 'round' : 'rounds'} left today`;
  if (glow >= GLOW.gameRoundCost) return `Extra round: ${GLOW.gameRoundCost} ✨ Glow · you have ${glow}`;
  // Only reached on a game's result screen (the picker shows the big message instead).
  return <OutOfGlow onTabChange={onTabChange} compact />;
}

export default function GamesTab({ gameRoundsLeftToday = 0, glow = 0, actions, onTabChange }) {
  const [openId, setOpenId] = useState(null); // null = the picker
  const [bests, setBests] = useState(loadAllBests);
  const canPlay = gameRoundsLeftToday > 0 || glow >= GLOW.gameRoundCost;
  const note = roundsNote(gameRoundsLeftToday, glow, onTabChange);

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
      <Game
        key={game.id}
        onFinish={onFinish}
        onStart={() => actions?.startGameRound?.() ?? false}
        best={bests[game.id]}
        canPlay={canPlay}
        note={note}
        onBack={() => setOpenId(null)}
      />
    );
  }

  return (
    <div className={styles.picker}>
      <p className={styles.heading}>PICK A GAME</p>
      <div className={styles.cardsWrap}>
        <ul className={`${styles.cards} ${canPlay ? '' : styles.resting}`}>
          {GAMES.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                className={styles.card}
                // Out of Glow: nothing to play, so the games don't open (the message says why)
                aria-disabled={!canPlay}
                onClick={() => canPlay && setOpenId(g.id)}
              >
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
        {!canPlay && (
          <div className={styles.outOfGlow}>
            <OutOfGlow onTabChange={onTabChange} />
          </div>
        )}
      </div>
      {canPlay && <p className={styles.note}>{note}</p>}
    </div>
  );
}

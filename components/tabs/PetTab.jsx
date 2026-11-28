'use client';

import { useEffect, useState } from 'react';
import { HOLD_MS } from '../Device';
import styles from './tabs.module.css';

const SPRITE_SRC = '/pet/idle.png';

// Hard-coded until the usePet hook is ready.
// Hidden values (names match the contract's stats). Not shown as bars.
const HIDDEN = { hunger: 70, energy: 60, happiness: 80 };

// Glow = average of the hidden full/energy/happy values.
const glow = Math.round((HIDDEN.hunger + HIDDEN.energy + HIDDEN.happiness) / 3);

const STATS = [
  { id: 'glow', label: 'Glow', value: glow, fill: 'var(--butter)' },
  { id: 'friendship', label: 'Friend', value: 55, fill: 'var(--lavender)' },
];

// 12×11 placeholder pet. o = outline, b = body, e = eyes/mouth, c = cheeks
const PIXELS = [
  '...oooooo...',
  '..obbbbbbo..',
  '.obbbbbbbbo.',
  'obbbbbbbbbbo',
  'obbebbbbebbo',
  'obbebbbbebbo',
  'obcbbbbbbcbo',
  'obbbbeebbbbo',
  '.obbbbbbbbo.',
  '..oobbbboo..',
  '....oooo....',
];
const PIXEL_CLASS = { o: styles.pxOutline, b: styles.pxBody, e: styles.pxOutline, c: styles.pxCheek };

// Temporary handlers until the usePet hook provides real actions.
function handleFeed() {
  console.log('Pet fed!');
}
function handlePlay() {
  console.log('Played with pet!');
}

// Sleep isn't a screen button: kids hold the device's B button (see PetApp).
const ACTIONS = [
  { id: 'feed', label: 'Feed', onClick: handleFeed, className: styles.feed },
  { id: 'play', label: 'Play', onClick: handlePlay, className: styles.play },
];

function PixelPet() {
  return (
    <svg
      className={styles.pixelPet}
      viewBox={`0 0 ${PIXELS[0].length} ${PIXELS.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {PIXELS.flatMap((row, y) =>
        [...row].map((ch, x) =>
          PIXEL_CLASS[ch] ? (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" className={PIXEL_CLASS[ch]} />
          ) : null,
        ),
      )}
    </svg>
  );
}

// bHolding: true while the device's physical B button is held (sleep is charging).
export default function PetTab({ bHolding = false }) {
  // Show the designer's sprite only once it has actually loaded; otherwise the pixel pet.
  const [hasSprite, setHasSprite] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setHasSprite(true);
    img.src = SPRITE_SRC;
    return () => {
      img.onload = null;
    };
  }, []);

  return (
    <div className={styles.petTab}>
      <div className={styles.petStage}>
        <div className={styles.bounce}>
          {hasSprite ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.sprite} src={SPRITE_SRC} alt="Your pet" />
          ) : (
            <PixelPet />
          )}
        </div>
      </div>

      <div className={styles.actions}>
        {ACTIONS.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`${styles.action} ${a.className}`}
            onClick={a.onClick}
          >
            {a.label}
          </button>
        ))}
      </div>

      <div className={styles.stats}>
        {STATS.map((s) => (
          <div key={s.id} className={styles.stat}>
            <span className={styles.statLabel}>{s.label}</span>
            <div
              className={styles.bar}
              role="meter"
              aria-label={s.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={s.value}
            >
              <div className={styles.barFill} style={{ width: `${s.value}%`, background: s.fill }} />
            </div>
          </div>
        ))}
      </div>

      <p className={styles.hint}>
        Hold{' '}
        <span className={styles.hintKey}>
          B
          {bHolding && (
            <svg
              className={styles.holdRing}
              viewBox="0 0 100 100"
              style={{ '--hold-ms': `${HOLD_MS}ms` }}
              aria-hidden="true"
            >
              <circle cx="50" cy="50" r="44" pathLength="100" />
            </svg>
          )}
        </span>{' '}
        to sleep zZ
      </p>
    </div>
  );
}

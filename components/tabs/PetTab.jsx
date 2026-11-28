'use client';

import { useEffect, useState } from 'react';
import { LOW_STAT, isMood } from '@/lib/contract';
import { HOLD_MS } from '../Device';
import styles from './tabs.module.css';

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

/**
 * Finds the best sprite for a mood: /pet/<mood>.png, then /pet/idle.png.
 * Returns null if neither loads (the pixel pet is shown instead).
 * Keeps the previous sprite on screen while the next one loads, so moods don't flicker.
 */
function useSprite(mood) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const candidates = [...(isMood(mood) ? [`/pet/${mood}.png`] : []), '/pet/idle.png'];

    const tryNext = (i) => {
      if (cancelled) return;
      if (i >= candidates.length) {
        setSrc(null);
        return;
      }
      const img = new Image();
      img.onload = () => !cancelled && setSrc(candidates[i]);
      img.onerror = () => tryNext(i + 1);
      img.src = candidates[i];
    };

    tryNext(0);
    return () => {
      cancelled = true;
    };
  }, [mood]);

  return src;
}

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * bHolding: true while the device's physical B button is held (sleep is charging).
 */
export default function PetTab({ pet, cooldowns, actions, bHolding = false }) {
  const sprite = useSprite(pet.mood);

  const bars = [
    { id: 'glow', label: 'Glow', value: pet.glow, fill: 'var(--butter)' },
    { id: 'friendship', label: 'Friend', value: pet.friendship, fill: 'var(--lavender)' },
  ];

  // Sleep isn't a screen button: kids hold the device's B button (see PetApp).
  const buttons = [
    { id: 'feed', label: 'Feed', onClick: actions.feed, resting: cooldowns.feed, className: styles.feed },
    { id: 'play', label: 'Play', onClick: actions.play, resting: cooldowns.play, className: styles.play },
  ];

  return (
    <div className={styles.petTab}>
      <div className={styles.petStage}>
        <div className={styles.bounce}>
          {sprite ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.sprite} src={sprite} alt={`${pet.name} is ${pet.mood}`} />
          ) : (
            <PixelPet />
          )}
        </div>
      </div>

      <div className={styles.actions}>
        {buttons.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`${styles.action} ${b.className}`}
            onClick={() => b.onClick()}
            disabled={b.resting}
            title={b.resting ? `${b.label} is resting` : undefined}
          >
            {b.label}
          </button>
        ))}
      </div>

      <div className={styles.stats}>
        {bars.map((s) => (
          <div key={s.id} className={`${styles.stat} ${s.value < LOW_STAT ? styles.low : ''}`}>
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

      <p className={`${styles.hint} ${cooldowns.sleep ? styles.hintResting : ''}`}>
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

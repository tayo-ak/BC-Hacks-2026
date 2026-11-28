'use client';

import { useEffect, useState } from 'react';
import { LOW_STAT, isMood } from '@/lib/contract';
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

function PhoneIcon() {
  return (
    <svg className={styles.callIcon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.6 3.5 9 3l1.6 4.2-2 1.4a11 11 0 0 0 6.8 6.8l1.4-2L21 15l-.5 2.4A2.5 2.5 0 0 1 18 19.5 15.5 15.5 0 0 1 4.5 6 2.5 2.5 0 0 1 6.6 3.5Z" />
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
 * Feed / Nap / Play are the device's physical buttons, so they're not on this screen.
 */
export default function PetTab({ pet, contacts = [], suggestCall = false }) {
  const sprite = useSprite(pet.mood);

  // The device is connected to one parent: the first contact.
  const parent = contacts?.[0];

  const bars = [
    { id: 'glow', label: 'Glow', value: pet.glow, fill: 'var(--peach)' },
    { id: 'friendship', label: 'Friend', value: pet.friendship, fill: 'var(--cotton-candy)' },
  ];

  return (
    <div className={styles.petTab}>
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
            <span className={styles.statValue} aria-hidden="true">
              {s.value}
            </span>
          </div>
        ))}
      </div>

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

      <div className={styles.callRow}>
        {parent && (
          <a
            className={`${styles.call} ${suggestCall ? styles.callSuggested : ''}`}
            href={`tel:${parent.phone}`}
            aria-label={`Call ${parent.name}`}
          >
            <PhoneIcon />
            Call
          </a>
        )}
      </div>
    </div>
  );
}

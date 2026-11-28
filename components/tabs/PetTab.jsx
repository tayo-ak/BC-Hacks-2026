'use client';

import { useEffect, useState } from 'react';
import styles from './tabs.module.css';

const SPRITE_SRC = '/pet/idle.png';

// Hard-coded until the usePet hook is ready.
const STATS = [
  { id: 'happiness', label: 'Happy', value: 80, fill: 'var(--cotton-candy)' },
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

export default function PetTab() {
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
    </div>
  );
}

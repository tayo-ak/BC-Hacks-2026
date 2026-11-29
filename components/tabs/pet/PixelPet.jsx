// The placeholder pet, drawn as pixel art (used until the designer's sprites exist).

import styles from '../PetTab.module.css';

// 12×11 grid. o = outline, b = body, e = eyes/mouth, c = cheeks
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

export default function PixelPet() {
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

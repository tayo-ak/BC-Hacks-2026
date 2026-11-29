'use client';

// Pet tab: picks the designer's sprite for the current mood (public/pet/<mood>.png),
// falling back to idle.png, then to the pixel pet.

import { useEffect, useState } from 'react';
import { isMood } from '@/lib/contract';

/**
 * Finds the best sprite for a mood: /pet/<mood>.png, then /pet/idle.png.
 * Returns null if neither loads (the pixel pet is shown instead).
 * Keeps the previous sprite on screen while the next one loads, so moods don't flicker.
 */
export default function useSprite(mood) {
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

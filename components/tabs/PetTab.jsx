'use client';

// The Pet tab: Glow / Friend bars, the pet, and the Call button.

import { LOW_STAT } from '@/lib/contract';
import { PhoneIcon } from '@/components/icons';
import { recordCall } from '@/lib/dayLog';
import PixelPet from './pet/PixelPet';
import useSprite from './pet/useSprite';
import styles from './PetTab.module.css';

// A short, visible sign of the pet's mood, next to the sprite (public/pet/<mood>.png;
// a missing mood falls back to idle.png, then to the pixel pet).
const MOOD_BADGE = {
  happy: null,
  excited: '✨ Yay!',
  sleepy: '💤 Zzz',
  hungry: '🍎 Snack?',
  sad: '💧 Needs a hug',
  talking: '💬 …',
};

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * Feed / Nap / Play are the device's physical buttons, so they're not on this screen.
 */
export default function PetTab({ pet, contacts = [], suggestCall = false, lastCare = null }) {
  const sprite = useSprite(pet.mood);

  // The device is connected to one parent: the first contact.
  const parent = contacts?.[0];

  // Glow is a currency (earned from tasks, spent on extras), so a low Glow bar never
  // pulses as a warning. Friendship is the pet's wellbeing: it pulses red when low.
  const bars = [
    { id: 'glow', label: 'Glow', value: pet.glow, fill: 'var(--peach)', warnWhenLow: false },
    { id: 'friendship', label: 'Friend', value: pet.friendship, fill: 'var(--cotton-candy)', warnWhenLow: true },
  ];

  return (
    <div className={styles.petTab}>
      <div className={styles.stats}>
        {bars.map((s) => (
          <div key={s.id} className={`${styles.stat} ${s.warnWhenLow && s.value < LOW_STAT ? styles.low : ''}`}>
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
        {/* "+3 ♥" floats up after a Feed / Play / Nap press (key = replay on every press) */}
        {lastCare && (
          <span key={lastCare.at} className={styles.carePop} aria-hidden="true">
            +{lastCare.amount} ♥
          </span>
        )}
        {MOOD_BADGE[pet.mood] && (
          <span className={styles.moodBadge} aria-hidden="true">
            {MOOD_BADGE[pet.mood]}
          </span>
        )}
        <div className={`${styles.bounce} ${pet.mood === 'sleepy' ? styles.still : ''}`} role="img" aria-label={`${pet.name} is ${pet.mood}`}>
          {sprite ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.sprite} src={sprite} alt="" />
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
            // Lets the parent page show "Called you" (the time only). The call itself is never stopped.
            onClick={() => recordCall()}
          >
            <PhoneIcon className={styles.callIcon} />
            Call
          </a>
        )}
      </div>
    </div>
  );
}

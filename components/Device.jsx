'use client';

import { AppleIcon, HeartIcon, MoonIcon } from './icons';
import styles from './Device.module.css';

/**
 * The handheld casing. Whatever you put inside <Device>…</Device> shows on the screen.
 *
 * The three physical buttons are always Feed / Nap / Play (on every tab).
 * onFeed / onNap / onPlay: tap handlers.
 * resting: { feed, nap, play }, true greys that button out (cooldown or still loading).
 */
export default function Device({ children, onFeed, onNap, onPlay, resting = {} }) {
  const buttons = [
    { id: 'feed', label: 'Feed', Icon: AppleIcon, onClick: onFeed, className: styles.feed },
    { id: 'nap', label: 'Nap', Icon: MoonIcon, onClick: onNap, className: styles.nap },
    { id: 'play', label: 'Play', Icon: HeartIcon, onClick: onPlay, className: styles.play },
  ];

  return (
    <div className={styles.casing}>
      <div className={styles.logo} aria-hidden="true">
        LUMO
      </div>

      <div className={styles.screen}>{children}</div>

      <div className={styles.buttons}>
        {buttons.map(({ id, label, Icon, onClick, className }) => (
          <div key={id} className={styles.buttonWrap}>
            <button
              type="button"
              className={`${styles.button} ${className}`}
              // aria-disabled (not disabled) so keyboard focus isn't dropped when a cooldown starts
              aria-disabled={Boolean(resting[id])}
              onClick={() => {
                if (!resting[id]) onClick?.();
              }}
              aria-label={label}
            >
              <Icon />
            </button>
            <span className={styles.buttonLabel} aria-hidden="true">
              {label}
            </span>
          </div>
        ))}
      </div>

      <div className={styles.speaker} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

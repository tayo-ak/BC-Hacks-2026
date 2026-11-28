'use client';

import styles from './Device.module.css';

// Simple line icons for the casing buttons (stroke uses currentColor = plum ink).
function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 7c-1.5-1.2-5-1.4-6.3 1.6-1.2 2.8.2 7.4 2.6 9.7 1.2 1.1 2.4 1 3.7.4 1.3.6 2.5.7 3.7-.4 2.4-2.3 3.8-6.9 2.6-9.7C17 5.6 13.5 5.8 12 7Z" />
      <path d="M12 7c0-1.8.6-3.2 2-4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />
    </svg>
  );
}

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

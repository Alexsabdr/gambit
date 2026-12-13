import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useColorScheme } from '@/lib/colorScheme';
import { Icon } from '@/ui/icons/Icon';
import { setSoundEnabled, soundEnabled } from '@/lib/sound';
import { BOARD_THEMES, ThemePicker, useBoardTheme } from '@/ui/theme';
import styles from './Shell.module.css';

const LINKS = [
  { to: '/', label: 'Новая партия', end: true },
  { to: '/play', label: 'Партия' },
  { to: '/analysis', label: 'Анализ' },
  { to: '/archive', label: 'Архив' },
  { to: '/editor', label: 'Расстановка' },
];

export function Shell() {
  const [scheme, toggleScheme] = useColorScheme();
  const [menu, setMenu] = useState<'root' | 'boards' | null>(null);
  const [sound, setSound] = useState(soundEnabled);
  const { theme, coordinates, setCoordinates } = useBoardTheme();
  const popover = useRef<HTMLDivElement>(null);
  const location = useLocation();

  // The menu closes on a click outside it or on Escape.
  useEffect(() => {
    if (!menu) return;
    const onPointer = (e: PointerEvent) => {
      if (!popover.current?.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  return (
    <div className={styles.shell} data-route={location.pathname.split('/')[1] || 'home'}>
      <a
        href="#main"
        className={styles.skip}
        onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}
      >
        К содержимому
      </a>
      <header className={styles.header}>
        <NavLink to="/" className={styles.mark} aria-label="Gambit — на главную">
          <svg viewBox="0 0 32 32" aria-hidden>
            <rect width="32" height="32" rx="7" />
            <path d="M16 6.5a3.6 3.6 0 0 1 2.3 6.4c1.8 1 3 2.6 3.2 4.5h-1.9l1.3 6.3H11.1l1.3-6.3h-1.9c.2-1.9 1.4-3.5 3.2-4.5A3.6 3.6 0 0 1 16 6.5zM9.5 24h13v2.6h-13z" />
          </svg>
          <span>Gambit</span>
        </NavLink>

        <nav className={styles.nav} aria-label="Разделы">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : '')}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.tools}>
          <div ref={popover} className={styles.popoverAnchor}>
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Ещё"
              aria-haspopup="menu"
              aria-expanded={menu !== null}
              onClick={() => setMenu((m) => (m ? null : 'root'))}
            >
              <Icon name="more" />
            </button>
            {menu === 'root' && (
              <div className={styles.popover} role="menu">
                <button type="button" role="menuitem" className={styles.item} onClick={() => setMenu('boards')}>
                  <Icon name="palette" />
                  <span>Тема доски</span>
                  <small>{BOARD_THEMES.find((t) => t.id === theme)?.name}</small>
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={coordinates}
                  className={styles.item}
                  onClick={() => setCoordinates(!coordinates)}
                >
                  <Icon name="grid" />
                  <span>Координаты</span>
                  <small>{coordinates ? 'вкл.' : 'выкл.'}</small>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.item}
                  onClick={() => {
                    toggleScheme();
                    setMenu(null);
                  }}
                >
                  <Icon name={scheme === 'dark' ? 'sun' : 'moon'} />
                  <span>{scheme === 'dark' ? 'Дневная тема' : 'Вечерняя тема'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.item}
                  onClick={() => {
                    setSoundEnabled(!sound);
                    setSound(!sound);
                  }}
                >
                  <Icon name={sound ? 'sound' : 'mute'} />
                  <span>Звук ходов</span>
                  <small>{sound ? 'вкл.' : 'выкл.'}</small>
                </button>
              </div>
            )}
            {menu === 'boards' && (
              <div className={`${styles.popover} ${styles.wide}`}>
                <button type="button" className={styles.backLink} onClick={() => setMenu('root')}>
                  <Icon name="prev" />
                  <span className="eyebrow">Тема доски</span>
                </button>
                <ThemePicker />
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

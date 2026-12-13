import { useEffect, useState } from 'react';

export type Scheme = 'light' | 'dark';
const KEY = 'gambit.scheme';

function initial(): Scheme {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Day or evening: follows the system until the person picks one, then remembers the choice. */
export function useColorScheme(): [Scheme, () => void] {
  const [scheme, setScheme] = useState<Scheme>(initial);
  useEffect(() => {
    document.documentElement.dataset.theme = scheme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', scheme === 'dark' ? '#1f1e1b' : '#efe9dd');
  }, [scheme]);
  const toggle = () =>
    setScheme((s) => {
      const next = s === 'dark' ? 'light' : 'dark';
      localStorage.setItem(KEY, next);
      return next;
    });
  return [scheme, toggle];
}

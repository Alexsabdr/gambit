import { useEffect } from 'react';

/** The tab title follows the screen: with several games open, tabs are told apart by it. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} — Gambit` : 'Gambit';
  }, [title]);
}

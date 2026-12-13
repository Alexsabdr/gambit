import { useEffect, useState } from 'react';

/** The current time, refreshed while `active`: running clocks re-render, stopped ones cost nothing. */
export function useNow(active: boolean, every = 100): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return active ? now : Date.now();
}

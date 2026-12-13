import { useEffect, useState } from 'react';

/**
 * The current time, refreshed while `active`: running clocks re-render, stopped ones cost nothing.
 * A stopped clock does not read the time at all, so a stale value here is harmless.
 */
export function useNow(active: boolean, every = 100): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

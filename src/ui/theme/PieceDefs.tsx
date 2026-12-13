/**
 * Gradients the themed piece sets paint with. Defined once in the page; pieces refer to them
 * through CSS variables, so the same piece paths become boxwood, silver or smoked glass.
 */
export function PieceDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden focusable="false">
      <defs>
        <linearGradient id="piece-boxwood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe9c8" />
          <stop offset="0.55" stopColor="#ebcc98" />
          <stop offset="1" stopColor="#c99d62" />
        </linearGradient>
        <linearGradient id="piece-ebony" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a4130" />
          <stop offset="0.45" stopColor="#2a1c13" />
          <stop offset="1" stopColor="#150d08" />
        </linearGradient>
        <linearGradient id="piece-silver" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f8fbff" />
          <stop offset="0.35" stopColor="#d5deea" />
          <stop offset="0.6" stopColor="#ffffff" />
          <stop offset="1" stopColor="#9fb0c6" />
        </linearGradient>
        <linearGradient id="piece-smoke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5b6a80" />
          <stop offset="0.3" stopColor="#1f2835" />
          <stop offset="0.55" stopColor="#3a475a" />
          <stop offset="1" stopColor="#0d121a" />
        </linearGradient>
        <linearGradient id="piece-ivory" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf3" />
          <stop offset="1" stopColor="#efe8d2" />
        </linearGradient>
      </defs>
    </svg>
  );
}

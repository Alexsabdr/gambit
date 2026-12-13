/**
 * Wood and maple are generated, not photographed: SVG turbulence stretched along the grain gives wood,
 * and the same noise cut into thin contour bands gives the rings of a maple board.
 * A few hundred bytes each, sharp at any size, and nobody's photograph.
 */
const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}")`;

interface Grain {
  base: string;
  /** rgb 0..1 of the streaks */
  streak: [number, number, number];
  /** along / across the grain */
  frequency: [number, number];
  strength: number;
  seed: number;
  width?: number;
  height?: number;
}

export function woodGrain({ base, streak, frequency, strength, seed, width = 640, height = 640 }: Grain): string {
  const [r, g, b] = streak;
  return uri(`
    <svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'>
      <filter id='g' x='0' y='0' width='100%' height='100%'>
        <feTurbulence type='fractalNoise' baseFrequency='${frequency[0]} ${frequency[1]}' numOctaves='4' seed='${seed}' stitchTiles='stitch'/>
        <feColorMatrix values='0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${strength} 0 0 0 ${-strength * 0.42}'/>
      </filter>
      <rect width='100%' height='100%' fill='${base}'/>
      <rect width='100%' height='100%' filter='url(#g)'/>
    </svg>`);
}

/** Maple: a light base, soft grain and thin darker rings where the noise crosses a few fixed levels. */
export function maple(seed = 5): string {
  return uri(`
    <svg xmlns='http://www.w3.org/2000/svg' width='900' height='600'>
      <filter id='rings' x='0' y='0' width='100%' height='100%'>
        <feTurbulence type='fractalNoise' baseFrequency='0.0022 0.0042' numOctaves='2' seed='${seed}' stitchTiles='stitch'/>
        <feComponentTransfer>
          <feFuncA type='table' tableValues='0 0 0 0.95 0 0 0 0 0.9 0 0 0 0 0.85 0 0 0 0.9 0 0 0'/>
        </feComponentTransfer>
        <feColorMatrix values='0 0 0 0 0.72  0 0 0 0 0.40  0 0 0 0 0.12  0 0 0 0.75 0'/>
        <feGaussianBlur stdDeviation='0.7'/>
      </filter>
      <filter id='fine' x='0' y='0' width='100%' height='100%'>
        <feTurbulence type='fractalNoise' baseFrequency='0.9 0.05' numOctaves='2' seed='${seed + 1}' stitchTiles='stitch'/>
        <feColorMatrix values='0 0 0 0 0.6  0 0 0 0 0.38  0 0 0 0 0.16  0.35 0 0 0 -0.1'/>
      </filter>
      <rect width='100%' height='100%' fill='#e5bd83'/>
      <rect width='100%' height='100%' filter='url(#fine)'/>
      <rect width='100%' height='100%' filter='url(#rings)'/>
    </svg>`);
}

/** Glass: no texture, a few large facets catching light, as a glass board does under a lamp. */
export const glassFacets = [
  'linear-gradient(118deg, transparent 52%, #ffffff12 52.2%, #ffffff05 68%, transparent 68.2%)',
  'linear-gradient(62deg, transparent 70%, #0000002e 70.2%)',
  'linear-gradient(160deg, #2f4361 0%, #22324b 55%, #18243a 100%)',
].join(', ');

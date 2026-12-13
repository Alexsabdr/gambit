/** A small hand-drawn icon set: only what the app uses, all on a 20×20 grid with a 1.6 stroke. */
const PATHS = {
  flip: 'M6 3v14M6 17l-3-3M6 17l3-3M14 17V3M14 3l-3 3M14 3l3 3',
  back: 'M8 5L3 10l5 5M3.5 10H12a5 5 0 0 1 0 10',
  hint: 'M10 2.5a5.5 5.5 0 0 0-3 10.1V15h6v-2.4A5.5 5.5 0 0 0 10 2.5zM7.5 17.5h5',
  draw: 'M4 8h12M4 12h12',
  flag: 'M5 18V3M5 3.5h10l-2.5 3.5L15 10.5H5',
  sound: 'M3 8h3l4-3.5v11L6 12H3zM13 7.5a3.5 3.5 0 0 1 0 5M15 5a7 7 0 0 1 0 10',
  mute: 'M3 8h3l4-3.5v11L6 12H3zM13 8l4 4M17 8l-4 4',
  first: 'M5 4v12M15 4l-6 6 6 6',
  prev: 'M12.5 4l-6 6 6 6',
  next: 'M7.5 4l6 6-6 6',
  last: 'M15 4v12M5 4l6 6-6 6',
  sun: 'M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M4 16l1.4-1.4M14.6 5.4L16 4',
  moon: 'M16.5 12.5A7 7 0 0 1 7.5 3.5a7 7 0 1 0 9 9z',
  grid: 'M3 3h14v14H3zM3 10h14M10 3v14',
  more: 'M4.5 10h.01M10 10h.01M15.5 10h.01',
  palette: 'M3 3h6v6H3zM11 11h6v6h-6zM11 3h6v6h-6zM3 11h6v6H3z',
  copy: 'M7 7h10v10H7zM13 7V3H3v10h4',
  download: 'M10 3v10M6 9l4 4 4-4M4 17h12',
  trash: 'M4 6h12M8 6V3.5h4V6M5.5 6l.8 11h7.4l.8-11',
  close: 'M5 5l10 10M15 5L5 15',
  engine:
    'M10 3v3M10 14v3M3 10h3M14 10h3M6 6l1.5 1.5M12.5 12.5L14 14M6 14l1.5-1.5M12.5 7.5L14 6M10 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

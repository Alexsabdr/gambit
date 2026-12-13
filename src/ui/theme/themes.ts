import { glassFacets, maple, woodGrain } from './textures';

export type BoardThemeId = 'club' | 'dark-wood' | 'glass' | 'tournament';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  note: string;
}

export const BOARD_THEMES: readonly BoardTheme[] = [
  { id: 'club', name: 'Клуб', note: 'Слоновая кость и шалфей, бумага и чернила' },
  { id: 'dark-wood', name: 'Тёмное дерево', note: 'Самшит и палисандр на ореховом столе' },
  { id: 'glass', name: 'Стекло', note: 'Матовое стекло, серебро и дымчатые фигуры' },
  { id: 'tournament', name: 'Турнир', note: 'Зелёная виниловая доска на кленовом столе' },
];

const boxwood = woodGrain({
  base: '#dcb57f',
  streak: [0.62, 0.42, 0.22],
  frequency: [0.006, 0.11],
  strength: 1.4,
  seed: 4,
});
const rosewood = woodGrain({
  base: '#6f4426',
  streak: [0.24, 0.13, 0.07],
  frequency: [0.005, 0.13],
  strength: 1.6,
  seed: 9,
});
const walnut = woodGrain({
  base: '#4b301c',
  streak: [0.17, 0.1, 0.05],
  frequency: [0.0026, 0.085],
  strength: 1.8,
  seed: 21,
  width: 1200,
  height: 500,
});

/**
 * Each theme is a set of CSS variables under [data-board-theme]. The board, the pieces and the table
 * read only these, so a preview tile shows its theme just by carrying the attribute.
 */
const VARIABLES: Record<BoardThemeId, Record<string, string>> = {
  club: {
    '--sq-light': 'var(--club-light)',
    '--sq-dark': 'var(--club-dark)',
    '--sq-light-image': 'none',
    '--sq-dark-image': 'none',
    '--sq-light-coord': 'var(--club-light-coord)',
    '--sq-dark-coord': 'var(--club-dark-coord)',
    '--frame': 'var(--club-frame)',
    '--table': 'var(--bg-deep)',
    '--table-ink': 'var(--ink)',
    '--piece-light-fill': 'var(--piece-light)',
    '--piece-dark-fill': 'var(--piece-dark)',
    '--piece-stroke': 'var(--piece-line)',
    '--piece-detail-light': 'var(--piece-line)',
    '--piece-detail-dark': 'var(--piece-light)',
  },
  'dark-wood': {
    '--sq-light': '#d8b27c',
    '--sq-dark': '#6f4426',
    '--sq-light-image': boxwood,
    '--sq-dark-image': rosewood,
    '--sq-light-coord': '#6f4426',
    '--sq-dark-coord': '#e6c99c',
    '--frame': '#2a190d',
    '--table': `${walnut} center / cover, #4b301c`,
    '--table-ink': '#f4e6d0',
    '--piece-light-fill': 'url(#piece-boxwood)',
    '--piece-dark-fill': 'url(#piece-ebony)',
    '--piece-stroke': '#20140b',
    '--piece-detail-light': '#5a3a1e',
    '--piece-detail-dark': '#c8a77a',
  },
  glass: {
    '--sq-light': '#8a9cb6',
    '--sq-dark': '#2c3c54',
    '--sq-light-image': 'linear-gradient(135deg, #ffffff40, #ffffff0a 60%, #ffffff1a)',
    '--sq-dark-image': 'linear-gradient(135deg, #ffffff1f, #ffffff05 60%, #00000014)',
    '--sq-light-coord': '#2b3a50',
    '--sq-dark-coord': '#b9c6d8',
    '--frame': '#1a2537',
    '--table': glassFacets,
    '--table-ink': '#e7eef8',
    '--piece-light-fill': 'url(#piece-silver)',
    '--piece-dark-fill': 'url(#piece-smoke)',
    '--piece-stroke': '#121a26',
    '--piece-detail-light': '#5c6d85',
    '--piece-detail-dark': '#c3d0e2',
  },
  tournament: {
    '--sq-light': '#f3f2ec',
    '--sq-dark': '#2f6d4f',
    '--sq-light-image': 'none',
    '--sq-dark-image': 'none',
    '--sq-light-coord': '#2f6d4f',
    '--sq-dark-coord': '#f3f2ec',
    '--frame': '#e9e7de',
    '--table': `${maple()} center / cover, #e5bd83`,
    '--table-ink': '#3b2a14',
    '--piece-light-fill': 'url(#piece-ivory)',
    '--piece-dark-fill': '#1b1b1a',
    '--piece-stroke': '#151514',
    '--piece-detail-light': '#3a3a36',
    '--piece-detail-dark': '#e9e6dc',
  },
};

export function themeStylesheet(): string {
  return Object.entries(VARIABLES)
    .map(([id, vars]) => {
      const body = Object.entries(vars)
        .map(([k, v]) => `  ${k}: ${v};`)
        .join('\n');
      return `[data-board-theme='${id}'] {\n${body}\n}`;
    })
    .join('\n\n');
}

export const DEFAULT_THEME: BoardThemeId = 'club';
export const isThemeId = (value: unknown): value is BoardThemeId => BOARD_THEMES.some((t) => t.id === value);

import { describe, expect, it } from 'vitest';
import { BOARD_THEMES, isThemeId, themeStylesheet } from './themes';

describe('board themes', () => {
  it('defines every variable the board reads, for every theme', () => {
    const css = themeStylesheet();
    for (const { id } of BOARD_THEMES) {
      const block = css.split(`[data-board-theme='${id}']`)[1].split('}')[0];
      for (const name of ['--sq-light', '--sq-dark', '--frame', '--table', '--piece-light-fill', '--piece-dark-fill']) {
        expect(block, `${id} ${name}`).toContain(`${name}:`);
      }
    }
  });

  it('recognises only known theme ids from storage', () => {
    expect(isThemeId('glass')).toBe(true);
    expect(isThemeId('neon')).toBe(false);
    expect(isThemeId(null)).toBe(false);
  });
});

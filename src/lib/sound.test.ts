import { describe, expect, it } from 'vitest';
import { setSoundEnabled, soundEnabled, soundFor } from './sound';

describe('sound', () => {
  it('picks the sound from the notation', () => {
    expect(soundFor('e4')).toBe('move');
    expect(soundFor('Nxe5')).toBe('capture');
    expect(soundFor('Qxf7#')).toBe('check');
    expect(soundFor('O-O+')).toBe('check');
  });

  it('remembers whether sound is on', () => {
    setSoundEnabled(false);
    expect(soundEnabled()).toBe(false);
    expect(localStorage.getItem('gambit.sound')).toBe('off');
    setSoundEnabled(true);
    expect(soundEnabled()).toBe(true);
  });
});

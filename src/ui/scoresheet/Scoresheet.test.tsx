import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BLACK, WHITE } from '@/chess';
import { Scoresheet } from './Scoresheet';

describe('Scoresheet', () => {
  it('writes moves in pairs and selects a position', () => {
    const onSelect = vi.fn();
    render(<Scoresheet sans={['e4', 'e5', 'Nf3']} firstColor={WHITE} current={3} onSelect={onSelect} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toBe('1e4e5');
    // the knight is drawn, not spelt
    expect(screen.getByRole('button', { current: true }).textContent).toBe('f3');
    fireEvent.click(screen.getByRole('button', { name: 'e5' }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('leaves the white cell empty when black starts', () => {
    render(<Scoresheet sans={['Kd7']} firstColor={BLACK} firstNumber={40} current={1} onSelect={() => {}} />);
    const row = screen.getByRole('listitem');
    expect(row.textContent).toBe('40d7');
    expect(row.querySelectorAll('button')).toHaveLength(1);
  });

  it('writes review marks after the moves', () => {
    render(
      <Scoresheet
        sans={['f3', 'e5', 'g4']}
        firstColor={WHITE}
        current={3}
        onSelect={() => {}}
        marks={[null, null, '??']}
      />,
    );
    expect(screen.getByRole('button', { current: true }).textContent).toBe('g4??');
  });
});

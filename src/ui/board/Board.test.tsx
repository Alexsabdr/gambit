import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { parseSquare, Position, START_FEN, toUci, type Move } from '@/chess';
import { Board } from './Board';

/** jsdom has no layout: presses go to the square elements, as a click without movement does in the browser. */
const square = (name: string) => document.querySelector(`[data-square="${parseSquare(name)}"]`)!;
const press = (name: string) => {
  fireEvent.pointerDown(square(name), { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  fireEvent.pointerUp(square(name), { pointerId: 1, clientX: 0, clientY: 0 });
};

function setup(fen = START_FEN) {
  const onMove = vi.fn<(m: Move) => void>();
  const pos = Position.fromFen(fen);
  render(<Board fen={fen} orientation={pos.turn} moves={pos.legalMoves()} onMove={onMove} />);
  return onMove;
}

describe('Board', () => {
  it('moves with two clicks', () => {
    const onMove = setup();
    press('e2');
    press('e4');
    expect(onMove).toHaveBeenCalledOnce();
    expect(toUci(onMove.mock.calls[0][0])).toBe('e2e4');
  });

  it('shows where the selected piece can go', () => {
    setup();
    press('g1');
    expect(square('f3').className).toMatch(/hint/);
    expect(square('h3').className).toMatch(/hint/);
    expect(square('e2').className).not.toMatch(/hint/);
  });

  it('ignores the opponent’s pieces and illegal targets', () => {
    const onMove = setup();
    press('e7');
    press('e5');
    press('e2');
    press('e5');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('asks which piece a pawn becomes', () => {
    const onMove = setup('7k/P7/8/8/8/8/8/K7 w - - 0 1');
    press('a7');
    press('a8');
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'белый конь' }));
    expect(toUci(onMove.mock.calls[0][0])).toBe('a7a8n');
  });

  it('can be played from the keyboard', () => {
    const onMove = setup();
    const board = screen.getByRole('application');
    act(() => board.focus());
    // the cursor starts on e2 for white
    fireEvent.keyDown(board, { key: 'Enter' });
    fireEvent.keyDown(board, { key: 'ArrowUp' });
    fireEvent.keyDown(board, { key: 'ArrowUp' });
    fireEvent.keyDown(board, { key: 'Enter' });
    expect(toUci(onMove.mock.calls[0][0])).toBe('e2e4');
  });

  it('names the pieces for screen readers', () => {
    setup();
    expect(square('e1').getAttribute('aria-label')).toBe('e1, белый король');
    expect(square('e4').getAttribute('aria-label')).toBe('e4');
  });

  it('queues a premove while the other side is to move', () => {
    const pos = Position.fromFen(START_FEN);
    const ahead = pos.clone();
    ahead.makeNull();
    const onPremove = vi.fn<(m: Move | null) => void>();
    const { rerender } = render(
      <Board fen={START_FEN} orientation={8} moves={[]} premoves={ahead.pseudoLegalMoves()} onPremove={onPremove} />,
    );
    press('e7');
    press('e5');
    expect(toUci(onPremove.mock.calls[0][0]!)).toBe('e7e5');

    rerender(
      <Board
        fen={START_FEN}
        orientation={8}
        moves={[]}
        premoves={ahead.pseudoLegalMoves()}
        premove={{ from: parseSquare('e7')!, to: parseSquare('e5')! }}
        onPremove={onPremove}
      />,
    );
    expect(square('e5').className).toMatch(/premove/);
    // a click on an empty square cancels it
    press('a4');
    expect(onPremove).toHaveBeenLastCalledWith(null);
  });

  it('draws the person’s own arrows and rings with the right button, and clears them with the left', () => {
    setup();
    const right = (from: string, to: string) => {
      fireEvent.pointerDown(square(from), { button: 2, pointerId: 2 });
      fireEvent.pointerUp(square(to), { button: 2, pointerId: 2 });
    };
    right('g1', 'f3');
    right('e5', 'e5');
    expect(document.querySelectorAll('svg[viewBox="0 0 8 8"] line')).toHaveLength(1);
    expect(document.querySelectorAll('svg[viewBox="0 0 8 8"] circle')).toHaveLength(1);
    // the same arrow again erases it
    right('g1', 'f3');
    expect(document.querySelectorAll('svg[viewBox="0 0 8 8"] line')).toHaveLength(0);
    press('a3');
    expect(document.querySelectorAll('svg[viewBox="0 0 8 8"] circle')).toHaveLength(0);
  });
});

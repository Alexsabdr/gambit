import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Clock } from './Clock';

describe('Clock', () => {
  it('reads the time aloud and raises the flag only in the last minute', () => {
    const { container, rerender } = render(<Clock ms={95_000} running low={false} />);
    expect(screen.getByLabelText('Осталось 1:35')).toBeTruthy();
    expect(container.querySelector('path')!.getAttribute('opacity')).toBe('0');
    rerender(<Clock ms={12_300} running low />);
    expect(screen.getByLabelText('Осталось 0:12.3')).toBeTruthy();
    expect(container.querySelector('path')!.getAttribute('opacity')).toBe('1');
  });
});

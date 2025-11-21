import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Spectrum } from './Spectrum';
import type { SpectrumCard } from '../types';

const card: SpectrumCard = { leftLabel: 'Cold', rightLabel: 'Hot', flipped: false };

const mockRect = {
  left: 0,
  top: 0,
  width: 300,
  height: 160,
  right: 300,
  bottom: 160,
  x: 0,
  y: 0,
  toJSON: () => ({}),
};

describe('Spectrum', () => {
  it('rotates needle based on guess value', () => {
    const { getByTestId, rerender } = render(
      <Spectrum card={card} target={null} guess={0} revealed={false} interactive={false} />,
    );
    expect(getByTestId('needle').getAttribute('style')).toContain('rotate(-90deg)');

    rerender(<Spectrum card={card} target={null} guess={50} revealed={false} interactive={false} />);
    expect(getByTestId('needle').getAttribute('style')).toContain('rotate(0deg)');

    rerender(<Spectrum card={card} target={null} guess={100} revealed={false} interactive={false} />);
    expect(getByTestId('needle').getAttribute('style')).toContain('rotate(90deg)');
  });

  it('shows target bands only when revealed', () => {
    const { getByTestId, queryByTestId, rerender } = render(
      <Spectrum card={card} target={42} guess={null} revealed={false} interactive={false} />,
    );
    expect(getByTestId('target-bands')).toHaveClass('opacity-0');

    rerender(<Spectrum card={card} target={42} guess={null} revealed interactive={false} />);
    expect(queryByTestId('target-bands')).toHaveClass('opacity-100');
  });

  it('invokes onGuessChange for mouse and touch', () => {
    const onGuessChange = vi.fn();
    const { getByTestId } = render(
      <Spectrum card={card} target={null} guess={null} revealed={false} interactive onGuessChange={onGuessChange} />,
    );
    const svg = getByTestId('spectrum-svg') as unknown as SVGSVGElement;
    // Mock geometry to make angle calculations deterministic
    (svg as any).getBoundingClientRect = () => mockRect;

    fireEvent.mouseDown(svg, { clientX: 300, clientY: 30 });
    fireEvent.touchStart(svg, { touches: [{ clientX: 20, clientY: 30 }] });

    expect(onGuessChange).toHaveBeenCalled();
    const values = onGuessChange.mock.calls.map(call => call[0]);
    for (const val of values) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(100);
    }
  });
});

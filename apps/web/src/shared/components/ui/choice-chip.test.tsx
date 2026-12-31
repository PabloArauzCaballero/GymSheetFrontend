import { fireEvent, render, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceChip } from './choice-chip';

describe('ChoiceChip', () => {
  it('se lee como botón de dos estados', () => {
    const view = within(render(<ChoiceChip selected>Fuerza</ChoiceChip>).container);
    expect(view.getByRole('button', { name: 'Fuerza' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('lo seleccionado usa el gris neutro, nunca el acento', () => {
    const view = within(render(<ChoiceChip selected>Fuerza</ChoiceChip>).container);
    const { className } = view.getByRole('button');
    expect(className).toContain('--chip-selected-bg');
    expect(className).not.toContain('bg-[var(--volt)]');
  });

  it('el ✓ solo aparece en el tamaño compacto seleccionado', () => {
    const compact = render(<ChoiceChip selected size="compact">A</ChoiceChip>).container;
    expect(compact.querySelector('svg')).not.toBeNull();
    const regular = render(<ChoiceChip selected>B</ChoiceChip>).container;
    expect(regular.querySelector('svg')).toBeNull();
    const idle = render(<ChoiceChip selected={false} size="compact">C</ChoiceChip>).container;
    expect(idle.querySelector('svg')).toBeNull();
  });

  it('avisa al pulsarlo', () => {
    const onClick = vi.fn();
    const view = within(render(<ChoiceChip onClick={onClick} selected={false}>Fuerza</ChoiceChip>).container);
    fireEvent.click(view.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

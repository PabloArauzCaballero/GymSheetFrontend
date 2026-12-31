import { render, screen } from '@testing-library/react';
import type { Program } from '@gymsheet/types';
import { describe, expect, it } from 'vitest';
import { PendingDecisionRow } from './pending-decision-row';

const program = { id: 'p9', rutinaNombre: 'Torso' } as unknown as Program;

describe('PendingDecisionRow', () => {
  it('pinta la fila y enlaza al programa cuando hay uno pendiente', () => {
    render(<PendingDecisionRow program={program} />);
    expect(screen.getByTestId('pending-decision')).toBeTruthy();
    expect(screen.getByText('Terminó Torso')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/programs/p9');
  });

  it('no pinta nada si no hay programa pendiente', () => {
    const { container } = render(<PendingDecisionRow program={null} />);
    expect(container.firstChild).toBeNull();
  });
});

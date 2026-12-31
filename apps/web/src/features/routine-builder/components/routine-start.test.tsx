import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RoutineStart } from './routine-start';

describe('RoutineStart', () => {
  it('ofrece los tres caminos y Repi es el principal', () => {
    render(<RoutineStart />);
    expect(screen.getByRole('link', { name: 'Que Repi la arme' })).toHaveAttribute('href', '/routines/new/repi');
    expect(screen.getByRole('link', { name: /La armo yo/u })).toHaveAttribute('href', '/routines/new/nombre');
    expect(screen.getByRole('link', { name: /Elegir plantilla/u })).toHaveAttribute('href', '/routines/new/plantilla');
    expect(screen.getByRole('heading', { level: 1, name: 'Crear rutina' })).toBeInTheDocument();
  });
});

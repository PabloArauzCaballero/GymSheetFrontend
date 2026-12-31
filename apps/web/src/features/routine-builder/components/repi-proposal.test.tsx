import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useReducer } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRepiSession, repiSessionReducer } from '@gymsheet/hooks';
import { BUNDLED_POOL } from '@gymsheet/routine-engine/test-pool';
import { Proposal } from './repi-proposal';

vi.mock('@/features/onboarding/services/onboarding-service', () => ({
  onboardingService: { get: () => new Promise(() => undefined) },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

function Harness() {
  const [session, dispatch] = useReducer(repiSessionReducer, undefined, () =>
    repiSessionReducer(
      createRepiSession({
        goal: 'HIPERTROFIA',
        level: 'INTERMEDIATE',
        days: 3,
        place: 'gym',
        limits: [],
        minutes: 60,
      }),
      {
        type: 'build',
        pool: BUNDLED_POOL,
      },
    ),
  );
  return <Proposal dispatch={dispatch} pool={BUNDLED_POOL} session={session} />;
}

afterEach(() => vi.useRealTimers());

describe('Proposal', () => {
  it('Quitar muestra el aviso, Deshacer lo restaura y el aviso se descarta solo a los 6 s', () => {
    vi.useFakeTimers();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Harness />
      </QueryClientProvider>,
    );
    const before = screen.getAllByRole('listitem').length;
    fireEvent.click(screen.getByTestId('remove-0-0'));
    expect(screen.getAllByText(/^Quitaste /u).length).toBe(2);
    fireEvent.click(screen.getByTestId('undo-remove'));
    expect(screen.queryByText(/^Quitaste /u)).toBeNull();
    expect(screen.getAllByRole('listitem').length).toBe(before);
    fireEvent.click(screen.getByTestId('remove-0-0'));
    act(() => {
      vi.advanceTimersByTime(6100);
    });
    expect(screen.queryByText(/^Quitaste /u)).toBeNull();
  });

  it('Cambiar abre alternativas y la barra solo tiene Otra opción y Aceptar', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Harness />
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('repi-another')).toBeInTheDocument();
    expect(screen.getByTestId('repi-accept')).toBeInTheDocument();
    expect(screen.getByTestId('repi-actions')).not.toContainElement(
      screen.getByTestId('repi-discard'),
    );
    fireEvent.click(screen.getByTestId('swap-0-0'));
    expect(screen.getByRole('dialog', { name: 'Cambiar por' })).toBeInTheDocument();
  });
});

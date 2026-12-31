import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../use-engine-pool', () => ({
  useEnginePool: () => ({
    data: { version: 'empty', exercises: [] },
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/onboarding/services/onboarding-service', () => ({
  onboardingService: {
    get: () =>
      Promise.resolve({
        primaryGoal: 'GAIN_MUSCLE',
        experienceLevel: 'BEGINNER',
        weeklyFrequency: 3,
        trainingLocation: 'GYM',
        availableEquipment: [],
        consentHealth: false,
        limitations: [],
        sessionMinutes: 45,
      }),
  },
}));

import { RepiBuilder } from './repi-builder';

describe('RepiBuilder con pool vacío', () => {
  it('muestra el estado de error con Reintentar y La armo yo, sin proponer una rutina vacía', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RepiBuilder />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      const skip = screen.queryByRole('button', { name: /Saltar/u });
      if (skip) fireEvent.click(skip);
      expect(screen.getByRole('heading', { name: 'Aún no podemos armarla' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'La armo yo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aceptar rutina' })).toBeNull();
  });
});

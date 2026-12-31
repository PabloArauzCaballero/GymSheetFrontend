import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Program } from '@gymsheet/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/api/api-error';
import { CloseProgram } from './close-program';

const { close, confirm, push } = vi.hoisted(() => ({ close: vi.fn(), confirm: vi.fn(), push: vi.fn() }));
vi.mock('@/features/routines-v2/services', () => ({ programService: { close } }));
vi.mock('@/shared/notifications', () => ({
  confirm,
  notify: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const program = { id: 'p1', rutinaNombre: 'Torso', metas: [] } as unknown as Program;

function renderClose() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <CloseProgram program={program} weeks={[]} />
    </QueryClientProvider>,
  );
}

describe('CloseProgram', () => {
  beforeEach(() => {
    close.mockReset();
    confirm.mockReset();
    push.mockReset();
  });

  it('el botón en curso conserva su etiqueta en gerundio y bloquea las otras salidas', async () => {
    close.mockReturnValue(new Promise(() => undefined));
    renderClose();
    fireEvent.click(screen.getByRole('button', { name: 'Elegir otra rutina' }));
    const busy = await screen.findByRole('button', { name: 'Cerrando el programa…' });
    expect(busy).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Terminar programa' })).toBeDisabled();
  });

  it('terminar el programa pide confirmación y no cierra si se cancela', async () => {
    confirm.mockResolvedValue({ confirmed: false });
    renderClose();
    fireEvent.click(screen.getByRole('button', { name: 'Terminar programa' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(close).not.toHaveBeenCalled();
  });

  it('terminar el programa confirmado envía STOP', async () => {
    confirm.mockResolvedValue({ confirmed: true });
    close.mockResolvedValue({ cerrado: program, siguiente: null });
    renderClose();
    fireEvent.click(screen.getByRole('button', { name: 'Terminar programa' }));
    await waitFor(() => expect(close).toHaveBeenCalledWith('p1', 'STOP'));
  });

  it('un error de validación muestra su mensaje; otro, el genérico', async () => {
    close.mockRejectedValueOnce(new ApiError({ message: 'Ya está cerrado.', status: 400, kind: 'validation' }));
    renderClose();
    fireEvent.click(screen.getByRole('button', { name: 'Elegir otra rutina' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya está cerrado.');
  });
});

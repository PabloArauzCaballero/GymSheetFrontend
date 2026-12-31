import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TemplatePicker } from './template-picker';

const push = vi.fn();
const recommended = vi.fn();
const copy = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/features/routines-v2/services', () => ({
  recommendationService: { recommended: (...a: unknown[]) => recommended(...a) },
  sharingService: { copy: (...a: unknown[]) => copy(...a) },
}));

const item = (id: string, nombre: string) => ({
  rutina: { id, nombre, diasPorSemana: 3, ejerciciosTotal: 18 },
  motivo: 'Encaja con tu objetivo',
});

function renderPicker() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TemplatePicker />
    </QueryClientProvider>,
  );
}

describe('TemplatePicker', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pinta las recomendaciones y «Usar como base» copia y abre la rutina', async () => {
    recommended.mockResolvedValue([item('a', 'Full body 3 días'), item('b', 'Torso pierna')]);
    copy.mockResolvedValue({ id: 'nueva' });
    renderPicker();
    fireEvent.click(await screen.findByRole('button', { name: 'Usar Full body 3 días como base' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/routines/nueva'));
    expect(copy).toHaveBeenCalledWith('a');
    expect(screen.getByText('Torso pierna')).toBeInTheDocument();
  });

  it('sin recomendaciones ofrece La armo yo', async () => {
    recommended.mockResolvedValue([]);
    renderPicker();
    expect(await screen.findByRole('link', { name: 'La armo yo' })).toHaveAttribute('href', '/routines/new/nombre');
  });

  it('con error ofrece reintentar', async () => {
    recommended.mockRejectedValue(new Error('x'));
    renderPicker();
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('si copiar falla muestra el motivo y permite reintentar', async () => {
    recommended.mockResolvedValue([item('a', 'Full body 3 días')]);
    copy.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 })).mockResolvedValueOnce({ id: 'n' });
    renderPicker();
    const button = await screen.findByRole('button', { name: 'Usar Full body 3 días como base' });
    fireEvent.click(button);
    expect(await screen.findByText('Esa plantilla ya no está disponible. Elige otra.')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Usar Full body 3 días como base' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/routines/n'));
  });

  it('un segundo toque mientras copia no crea otra copia', async () => {
    recommended.mockResolvedValue([item('a', 'Full body 3 días')]);
    copy.mockReturnValue(new Promise(() => undefined));
    renderPicker();
    const button = await screen.findByRole('button', { name: 'Usar Full body 3 días como base' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(copy).toHaveBeenCalledTimes(1));
    fireEvent.click(button);
    expect(copy).toHaveBeenCalledTimes(1);
  });
});

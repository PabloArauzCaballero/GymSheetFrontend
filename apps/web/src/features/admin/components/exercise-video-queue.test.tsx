import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseVideoReview } from '@/shared/api/contracts';

const { list, approve, reject } = vi.hoisted(() => ({ list: vi.fn(), approve: vi.fn(), reject: vi.fn() }));

vi.mock('@/features/admin/services/exercise-video-admin-service', () => ({
  exerciseVideoAdminService: { list, approve, reject },
}));
vi.mock('@/shared/notifications', () => ({
  confirm: vi.fn().mockResolvedValue({ confirmed: true }),
  notify: { success: vi.fn(), error: vi.fn() },
}));

const { ExerciseVideoQueue } = await import('./exercise-video-queue');

const row: ExerciseVideoReview = {
  id: '0190e2cb-a6d4-7ec3-8f91-a6c735631501',
  videoId: 'dQw4w9WgXcQ',
  language: 'en',
  title: 'Squat guide',
  channelName: 'Squat University',
  channelUrl: 'https://www.youtube.com/@su',
  startSeconds: null,
  endSeconds: null,
  exerciseId: 'e1',
  exerciseName: 'Sentadilla',
  status: 'PROPOSED',
  priority: 100,
  rejectedReason: null,
  verifiedAt: null,
  createdAt: '2026-12-30T00:00:00.000Z',
};

function renderQueue() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ExerciseVideoQueue />
    </QueryClientProvider>,
  );
}

describe('ExerciseVideoQueue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.mockResolvedValue({ items: [row], nextCursor: null });
    approve.mockResolvedValue({ ...row, status: 'APPROVED' });
  });

  it('lista lo pendiente con crédito, idioma y vista previa bajo demanda', async () => {
    renderQueue();
    expect(await screen.findByText('Sentadilla')).toBeTruthy();
    expect(list).toHaveBeenCalledWith('PROPOSED', null);
    expect(screen.getByText('Vídeo de Squat University en YouTube')).toBeTruthy();
    expect(screen.getByText(/aviso «En inglés»/u)).toBeTruthy();
    expect(document.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vista previa' }));
    expect(document.querySelector('iframe')?.getAttribute('src')).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });

  it('aprueba con el id de la fila', async () => {
    renderQueue();
    fireEvent.click(await screen.findByRole('button', { name: /Aprobar/u }));
    await waitFor(() => expect(approve).toHaveBeenCalledWith(row.id));
  });

  it('rechaza solo tras confirmar', async () => {
    reject.mockResolvedValue({ ...row, status: 'REJECTED' });
    renderQueue();
    fireEvent.click(await screen.findByRole('button', { name: /Rechazar vídeo de/u }));
    await waitFor(() => expect(reject).toHaveBeenCalledWith(row.id));
  });

  it('muestra el vacío del estado elegido', async () => {
    list.mockResolvedValue({ items: [], nextCursor: null });
    renderQueue();
    expect(await screen.findByText('No hay vídeos esperando revisión.')).toBeTruthy();
  });
});

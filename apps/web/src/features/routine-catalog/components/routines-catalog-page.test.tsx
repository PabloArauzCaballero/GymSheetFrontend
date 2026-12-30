import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RoutinesCatalogPage } from './routines-catalog-page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/training/services/training-service', () => ({
  trainingService: { myAssignments: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/features/routines-v2/services', () => ({
  sharingService: { myInvitations: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/features/training/components/routine-import-dialog', () => ({
  RoutineImportDialog: () => <button type="button">Importar</button>,
}));
vi.mock('@/features/routine-progress-export/components/download-progress-dialog', () => ({
  DownloadProgressDialog: () => <button type="button">Descargar progreso</button>,
}));
vi.mock('@/features/training/components/week-plan', () => ({ WeekPlan: () => null }));
vi.mock('@/features/programs/components/program-cards', () => ({ ProgramCards: () => null }));
vi.mock('../hooks', () => ({
  useCatalogState: () => ({
    state: { tab: 'mias' },
    searchText: '',
    setSearchText: vi.fn(),
    update: vi.fn(),
    clear: vi.fn(),
  }),
}));
vi.mock('./catalog-filters', () => ({ CatalogFilters: () => null }));
vi.mock('./catalog-list', () => ({ CatalogList: () => null }));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RoutinesCatalogPage />
    </QueryClientProvider>,
  );
}

describe('cabecera de Rutinas en móvil', () => {
  it('«Más» alterna aria-expanded con nombre accesible estable y las tres acciones están en el DOM', () => {
    renderPage();
    const more = screen.getByRole('button', { name: 'Más' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('Importar')).toBeTruthy();
    expect(screen.getByText('Descargar progreso')).toBeTruthy();
    expect(screen.getByText('Plan de cardio')).toBeTruthy();
    fireEvent.click(more);
    expect(screen.getByRole('button', { name: 'Más' }).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('false');
  });

  it('el DOM sigue el orden visual: Nueva rutina, Más y luego el grupo secundario', () => {
    renderPage();
    const nueva = screen.getByText('Nueva rutina');
    const mas = screen.getByText('Más');
    const cardio = screen.getByText('Plan de cardio');
    expect(nueva.compareDocumentPosition(mas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(mas.compareDocumentPosition(cardio) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

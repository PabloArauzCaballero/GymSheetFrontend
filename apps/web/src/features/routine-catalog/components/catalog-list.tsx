'use client';

import { onlineManager, useInfiniteQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { ClipboardList, Search, WifiOff } from 'lucide-react';
import { EmptyState } from '@/shared/components/feedback/empty-state';
import { ErrorPanel } from '@/shared/components/feedback/error-panel';
import { SkeletonCardGrid, SkeletonScreen } from '@/shared/components/feedback/skeleton';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { routineV2Keys } from '@/features/routines-v2/keys';
import { catalogService } from '@/features/routines-v2/services';
import { buildMineSections } from '@gymsheet/hooks';
import type { RoutineCard as RoutineCardData, RoutineCatalogQuery } from '@gymsheet/types';
import { activeFilterCount, toCatalogQuery, toMineQueries, type CatalogState } from '../catalog-state';
import { InvitationCard } from './invitation-card';
import { RoutineCard } from './routine-card';

function emptyCopy(state: CatalogState, filtered: boolean) {
  if (filtered) {
    return {
      title: 'Ninguna rutina coincide',
      description: 'Prueba con otra búsqueda o quita algún filtro para ver más resultados.',
    };
  }
  if (state.tab === 'comunidad') {
    return {
      title: 'Aún no hay rutinas de la comunidad',
      description: 'Cuando alguien publique una rutina aparecerá aquí para que la copies.',
    };
  }
  return {
    title: 'Aún no tienes rutinas',
    description: 'Crea tu primera rutina por pasos, guarda una de la comunidad o espera la de tu entrenador.',
  };
}

type Query = Omit<RoutineCatalogQuery, 'cursor'>;

/** Una consulta paginada por cursor; `enabled` apaga las que la pestaña no usa. */
function useScopeList(query: Query, enabled: boolean) {
  return useInfiniteQuery({
    enabled,
    queryKey: routineV2Keys.catalog(query),
    queryFn: ({ pageParam }) =>
      catalogService.list({ ...query, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: '',
    getNextPageParam: (page) => page.siguienteCursor ?? undefined,
  });
}

/** La lista de una pestaña: carga, error, vacío y «Cargar más» por cursor. */
export function CatalogList({
  state,
  onClearFilters,
}: Readonly<{ state: CatalogState; onClearFilters: () => void }>) {
  const mineView = state.tab === 'mias';
  const mineQueries = toMineQueries(state);
  const community = useScopeList(toCatalogQuery(state), !mineView);
  const mine = useScopeList(mineQueries.mine, mineView);
  const shared = useScopeList(mineQueries.shared, mineView);
  const official = useScopeList(mineQueries.official, mineView);
  const lists = mineView ? [mine, shared, official] : [community];
  const list = {
    isPending: lists.some((item) => item.isPending),
    isError: lists.some((item) => item.isError),
    error: lists.find((item) => item.isError)?.error ?? null,
    data: lists.some((item) => item.data) ? true : undefined,
    fetchStatus: lists.some((item) => item.fetchStatus === 'paused') ? ('paused' as const) : ('idle' as const),
    hasNextPage: lists.some((item) => item.hasNextPage),
    isFetchingNextPage: lists.some((item) => item.isFetchingNextPage),
    refetch: () => Promise.all(lists.map((item) => item.refetch())),
    fetchNextPage: () => lists.find((item) => item.hasNextPage)?.fetchNextPage(),
  };
  // Sin red React Query pausa la petición en vez de fallarla, y con la caché fresca ni
  // siquiera la intenta: el estado de la conexión se lee aparte y se dice con claridad.
  const online = useSyncExternalStore(
    (notify) => onlineManager.subscribe(notify),
    () => onlineManager.isOnline(),
    () => true,
  );
  const offline = !online || list.fetchStatus === 'paused';
  if (list.isPending && offline) {
    return (
      <EmptyState
        description="Revisa tu conexión: en cuanto vuelva, cargamos las rutinas."
        icon={<WifiOff className="size-6" />}
        title="Sin conexión"
      />
    );
  }
  if (list.isPending) {
    return (
      <SkeletonScreen label="Cargando rutinas">
        <SkeletonCardGrid count={3} />
      </SkeletonScreen>
    );
  }
  if (list.isError && !list.data) {
    return <ErrorPanel message={list.error?.message ?? 'No se pudieron cargar las rutinas.'} onRetry={() => void list.refetch()} />;
  }

  const cardsOf = (item: typeof community): RoutineCardData[] => item.data?.pages.flatMap((page) => page.items) ?? [];
  // «Mis rutinas»: invitaciones sin aceptar primero (esperan respuesta), lo
  // tuyo después y las oficiales REPP al final bajo su rótulo.
  const sections = mineView
    ? buildMineSections({ mine: cardsOf(mine), shared: cardsOf(shared), official: cardsOf(official) })
    : [{ key: 'community' as const, title: null, cards: cardsOf(community) }];
  const items = sections.flatMap((section) => section.cards);
  const filtered = activeFilterCount(state) > 0;

  return (
    <div className="grid gap-4">
      {offline && !list.isPending ? (
        <div
          className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-sm text-[var(--warning-text)]"
          role="status"
        >
          <WifiOff aria-hidden className="size-4 shrink-0" />
          <span>Sin conexión. Te mostramos lo último que cargamos.</span>
        </div>
      ) : null}
      {list.isError ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-sm text-[var(--warning-text)]"
          role="status"
        >
          <span>No se pudo actualizar. Te mostramos lo último que cargamos.</span>
          <Button onClick={() => void list.refetch()} size="sm" variant="secondary">
            Reintentar
          </Button>
        </div>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          action={
            filtered ? (
              <Button onClick={onClearFilters} variant="secondary">
                Limpiar filtros
              </Button>
            ) : mineView ? (
              <ButtonLink href="/routines/new" variant="primary">
                Crear rutina
              </ButtonLink>
            ) : null
          }
          description={emptyCopy(state, filtered).description}
          icon={filtered ? <Search className="size-6" /> : <ClipboardList className="size-6" />}
          title={emptyCopy(state, filtered).title}
        />
      ) : (
        <div className="grid gap-6" data-testid="routine-list">
          {sections.map((section) => (
            <section aria-label={section.title ?? 'Rutinas'} className="grid gap-3" key={section.key}>
              {section.title ? <h2 className="t-subhead text-[var(--text-muted)]">{section.title}</h2> : null}
              <ul className="stagger grid list-none gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {section.cards.map((routine) => (
                  <li key={routine.id}>
                    {section.key === 'invitations' ? (
                      <InvitationCard routine={routine} />
                    ) : (
                      <RoutineCard routine={routine} showVisibility={mineView} />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {list.hasNextPage ? (
        <div className="flex justify-center">
          <Button loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} variant="secondary">
            Cargar más
          </Button>
        </div>
      ) : null}
    </div>
  );
}

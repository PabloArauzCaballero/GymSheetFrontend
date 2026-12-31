import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cardioModalityLabels } from '@gymsheet/hooks';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import {
  activeFilterCount,
  buildMineSections,
  emptyCatalogFilters,
  hasActiveFilters,
  initialCatalogFilters,
  type CatalogFilterState,
  type CatalogTab,
} from '@gymsheet/hooks';
import { ApiError } from '@gymsheet/api-client';
import { profileService, programService, routineService, routineSharingService } from '@/api/services';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { EmptyState, ErrorState } from '@/components/feedback';
import { FilterChip } from '@/components/filter-chip';
import { ScrollScreen, ScreenHeader, Section } from '@/components/layout';
import { FilterButton } from '@/components/filter-button';
import { EnterUp } from '@/components/motion';
import { Text as AppText } from '@/components/text';
import { TourTarget, useScreenTour } from '@/components/tour';
import { useTourStore } from '@/state/tour-store';
import { routes } from '@/lib/routes';
import { Button } from '@/components/ui';
import { SearchField } from '@/features/routine-catalog/search-field';
import { WeekDaySheet, WeekPlan, type WeekSession } from '@/components/week-plan';
import { useActivePrograms } from '@/features/programs/use-active-programs';
import { ActiveProgramsCompact } from '@/features/programs/active-programs-compact';
import { MoreButton, MoreSheet, type MoreAction } from '@/features/routine-detail/more-sheet';
import { CatalogFiltersSheet } from '@/features/routine-catalog/catalog-filters';
import { CatalogTabBar } from '@/features/routine-catalog/catalog-tab-bar';
import { InvitationCard } from '@/features/routine-catalog/invitation-card';
import { RoutineCardSkeleton, RoutineCardView } from '@/features/routine-catalog/routine-card';
import { useRoutineCatalog } from '@/features/routine-catalog/use-routine-catalog';
import { DownloadProgressWizardModal } from '@/features/routine-catalog/download-progress-wizard-modal';
import { GOAL_LABEL } from '@/lib/format';
import { colors, fontSizes, spacing } from '@/theme';

/** Una sesión de «Tu semana» con su destino: la hoja del día la abre al elegirla. */
type PickableSession = WeekSession & { open: () => void };

const EMPTY_COPY: Record<string, { title: string; message: string }> = {
  // «Con estos filtros» solo si hay filtros: sin ninguno, el catálogo está vacío y punto.
  filtered: {
    title: 'Ninguna rutina con estos filtros',
    message: 'Prueba con otro objetivo o quita algún filtro.',
  },
  // Mis rutinas con texto en el buscador: sí hay rutinas, solo que ninguna coincide.
  searching: {
    title: 'Ninguna rutina coincide',
    message: 'Prueba con otro nombre.',
  },
  public: {
    title: 'Aún no hay rutinas de la comunidad',
    message: 'Cuando alguien publique una, la verás aquí.',
  },
  mine: {
    title: 'Aún no tienes rutinas',
    message: 'Crea la tuya, guarda una de la comunidad o pídesela a tu entrenador.',
  },
};

/** Pestaña Rutinas con la bandera `routinesV2` (RF-01). */
export function RoutinesCatalogScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<CatalogTab>('mine');
  const [filters, setFiltersState] = useState<CatalogFilterState>(emptyCatalogFilters);
  // El objetivo del perfil precarga el filtro (C7) una sola vez y solo si la
  // persona no ha tocado los filtros: nunca se pisa una elección suya.
  const touched = useRef(false);
  const setFilters = (next: CatalogFilterState) => {
    touched.current = true;
    setFiltersState(next);
  };
  const [search, setSearch] = useState('');
  const [sheet, setSheet] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadWizardOpen, setDownloadWizardOpen] = useState(false);
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const openTour = useTourStore((state) => state.open);
  const debounced = useDebouncedValue(search, 350);
  const applied = useMemo(() => ({ ...filters, q: debounced }), [filters, debounced]);
  useScreenTour('routines');

  const profile = useQuery({
    queryKey: ['profile', 'me'],
    queryFn: () => profileService.get(),
    retry: (failures, error) => !(error instanceof ApiError && error.kind === 'not-found') && failures < 1,
  });
  const profileGoal = profile.data?.objetivo ?? null;
  useEffect(() => {
    if (profileGoal && !touched.current) setFiltersState(initialCatalogFilters(profileGoal));
  }, [profileGoal]);

  // «Mis rutinas» junta tres consultas (lo creado, lo compartido conmigo y las
  // oficiales REPP) y solo se filtra por texto; «Comunidad» es una sola con
  // todos los filtros. Cada pestaña pide lo suyo y nada más.
  const mineView = tab === 'mine';
  const searching = mineView && debounced.trim().length > 0;
  const emptyKey = searching ? 'searching' : tab === 'public' && hasActiveFilters(applied) ? 'filtered' : tab;
  const mineFilters = useMemo(() => ({ ...emptyCatalogFilters, q: debounced }), [debounced]);
  const publicList = useRoutineCatalog('public', applied, { enabled: !mineView });
  const mineList = useRoutineCatalog('mine', mineFilters, { enabled: mineView });
  const sharedList = useRoutineCatalog('shared', mineFilters, { enabled: mineView });
  const officialList = useRoutineCatalog('official', mineFilters, { enabled: mineView });
  const lists = mineView ? [mineList, sharedList, officialList] : [publicList];
  const assignments = useQuery({
    queryKey: ['routines', 'assignments', 'me'],
    queryFn: () => routineService.myAssignments(),
  });
  const invitations = useQuery({
    queryKey: ['routine-invitations', 'PENDING'],
    queryFn: () => routineSharingService.myInvitations('PENDING'),
  });

  const programs = useActivePrograms();
  const pull = usePullRefresh(() =>
    Promise.all([
      ...lists.map((list) => list.refetch()),
      assignments.refetch(),
      invitations.refetch(),
      queryClient.invalidateQueries({ queryKey: ['programs'] }),
    ]),
  );
  const strengthProgram = programs.data?.fuerza ?? null;
  // El programa que cerró el worker espera «¿Qué sigue?»: se lista, pero no suma días a la semana.
  const pendingProgram = strengthProgram ? null : (programs.data?.pendienteDecision ?? null);
  const cardioProgram = programs.data?.cardio ?? null;
  const strengthRoutine = useQuery({
    queryKey: ['routine', strengthProgram?.rutinaId],
    queryFn: () => routineService.get(strengthProgram?.rutinaId ?? ''),
    enabled: Boolean(strengthProgram?.rutinaId),
  });
  const cardioPlans = useQuery({
    queryKey: ['cardio-plans'],
    queryFn: () => programService.cardioPlans(),
    enabled: Boolean(cardioProgram),
  });
  const assigned = assignments.data?.filter((item) => item.estado === 'ACTIVE') ?? [];
  const pending = invitations.data?.length ?? 0;
  const open = (id: string) => router.push({ pathname: '/routines/[id]', params: { id } });

  // «Tu semana» junta lo que convive: el día de pesas, el cardio y las
  // asignadas, un punto por sesión. Los días de la rutina van 1 (lunes) a 7
  // (domingo); la tira usa `getDay()`, de ahí el `% 7`.
  const weekSessions: PickableSession[] = [
    ...(strengthProgram && strengthRoutine.data
      ? strengthRoutine.data.dias.flatMap((day) =>
          day.diaSemana === null
            ? []
            : [
                {
                  key: `strength-${day.id}`,
                  day: day.diaSemana % 7,
                  kind: 'strength' as const,
                  title: strengthRoutine.data.nombre,
                  detail: day.nombre,
                  open: () =>
                    router.push({
                      pathname: '/routines/[id]/dia/[diaId]',
                      params: { id: strengthRoutine.data.id, diaId: day.id },
                    }),
                },
              ],
        )
      : []),
    ...(() => {
      const plan = cardioPlans.data?.find((candidate) => candidate.id === cardioProgram?.cardioPlanId);
      return plan
        ? plan.diasSemana.map((day) => ({
            key: `cardio-${plan.id}-${day}`,
            day: day % 7,
            kind: 'cardio' as const,
            title: `Cardio · ${cardioModalityLabels[plan.modalidad]}`,
            detail: `${plan.minutosObjetivo} min`,
            open: () => router.push({ pathname: '/routines/activa', params: { tipo: 'cardio' } }),
          }))
        : [];
    })(),
    ...assigned
      // La rutina activada también puede venir asignada: no se pinta dos veces.
      .filter((item) => item.rutina && item.rutina.id !== strengthProgram?.rutinaId)
      .flatMap((item) =>
        item.diasSemana.map((day) => ({
          key: `assigned-${item.id}-${day}`,
          day,
          kind: 'assigned' as const,
          title: item.rutina?.nombre.split('—').pop()?.trim() ?? 'Rutina',
          open: () => open(item.rutina?.id ?? ''),
        })),
      ),
  ];

  // Lo poco frecuente de la cabecera va al menú ⋯ (2026-10-18): las cuatro
  // fichas y el «?» ocupaban la mitad de arriba, que ahora es de la semana.
  const menu: MoreAction[] = [
    {
      key: 'create',
      label: 'Crear rutina',
      icon: 'add-circle',
      description: 'Diseña una rutina desde cero',
      onPress: () => router.push('/routines/new'),
    },
    {
      key: 'exercises',
      label: 'Explorar ejercicios',
      icon: 'barbell',
      description: 'Catálogo con técnica y músculos',
      onPress: () => router.push(routes.exercises()),
    },
    {
      key: 'download-progress',
      label: 'Descargar progreso',
      icon: 'cloud-download',
      description: 'Exportar historial en Excel, CSV o PDF',
      afterClose: true,
      onPress: () => setDownloadWizardOpen(true),
    },
    ...(programs.data && !programs.data.cardio
      ? [
          {
            key: 'cardio',
            label: 'Plan de cardio',
            icon: 'pulse' as const,
            description: 'Añadir sesiones aeróbicas',
            onPress: () => router.push('/routines/cardio/new'),
          },
        ]
      : []),
    {
      key: 'music',
      label: 'Música',
      icon: 'musical-notes',
      description: 'Playlists y ritmos para entrenar',
      onPress: () => router.push('/routines/musica'),
    },
    {
      key: 'guide',
      label: 'Ver la guía de esta pantalla',
      icon: 'help-circle',
      description: 'Tour interactivo de la sección',
      afterClose: true,
      onPress: () => openTour('routines'),
    },
  ];
  const pagesOf = (list: typeof publicList) => list.data?.pages.flatMap((page) => page.items) ?? [];
  const sections = mineView
    ? buildMineSections({ mine: pagesOf(mineList), shared: pagesOf(sharedList), official: pagesOf(officialList) })
    : [{ key: 'public' as const, title: null, cards: pagesOf(publicList) }];
  const cards = sections.flatMap((section) => section.cards);
  // Una sola vista de las consultas de la pestaña.
  const nextList = lists.find((list) => list.hasNextPage);
  const catalog = {
    data: lists.some((list) => list.data) ? true : undefined,
    isPending: lists.some((list) => list.isPending),
    isError: lists.some((list) => list.isError),
    error: lists.find((list) => list.isError)?.error ?? null,
    hasNextPage: Boolean(nextList),
    isFetchingNextPage: lists.some((list) => list.isFetchingNextPage),
    refetch: () => Promise.all(lists.map((list) => list.refetch())),
    fetchNextPage: () => nextList?.fetchNextPage(),
  };
  const count = activeFilterCount(filters);

  return (
    <ScrollScreen
      gap={spacing.mdl}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      <ScreenHeader
        action={
          <TourTarget id="routines.create">
            <MoreButton
              accessibilityLabel="Más: crear rutina, ejercicios, cardio, música y guía"
              onPress={() => setMenuOpen(true)}
              testID="routines-more"
            />
          </TourTarget>
        }
        title="Rutinas"
      />
      <MoreSheet actions={menu} onClose={() => setMenuOpen(false)} title="Rutinas" visible={menuOpen} />
      <DownloadProgressWizardModal
        onClose={() => setDownloadWizardOpen(false)}
        visible={downloadWizardOpen}
      />

      {weekSessions.length > 0 ? (
        <Section index={0} title="Tu semana">
          <TourTarget id="routines.week">
            <WeekPlan onPickDay={setPickedDay} sessions={weekSessions} />
          </TourTarget>
        </Section>
      ) : null}
      <WeekDaySheet
        day={pickedDay}
        onClose={() => setPickedDay(null)}
        onPick={(session) => session.open()}
        sessions={weekSessions}
      />

      <ActiveProgramsCompact cardio={cardioProgram} strength={strengthProgram ?? pendingProgram} />

      {/* El catálogo: pestañas y búsqueda juntas, a 12 entre sí. Un solo título
          en la pantalla («Rutinas»): el segmentado ya dice qué se explora, así
          que el «Explorar» de encima y la fila de objetivos sobraban (2026-10-18).
          El objetivo vive en Filtros; si hay uno puesto, se ve aquí como una
          sola ficha que se quita al tocarla. */}
      <View style={{ gap: spacing.smd }}>
        <CatalogTabBar onChange={setTab} pendingInvitations={pending} value={tab} />

        <View
          style={{
            flexDirection: 'row',
            gap: spacing.sm,
            alignItems: 'center',
          }}
        >
          <SearchField onChangeText={setSearch} value={search} />
          {tab === 'public' ? <FilterButton count={count} onPress={() => setSheet(true)} /> : null}
        </View>

        {tab === 'public' && filters.objetivo ? (
          <View style={{ flexDirection: 'row' }} testID="goal-chips">
            <FilterChip
              accessibilityLabel={`Quitar el filtro ${GOAL_LABEL[filters.objetivo]}`}
              label={
                profileGoal && filters.objetivo === profileGoal
                  ? `${GOAL_LABEL[filters.objetivo]} · tu objetivo`
                  : GOAL_LABEL[filters.objetivo]
              }
              onPress={() => setFilters({ ...filters, objetivo: null })}
              selected
              testID={`goal-chip-${filters.objetivo}`}
            />
          </View>
        ) : null}
      </View>

      <CatalogFiltersSheet
        onChange={setFilters}
        onClose={() => setSheet(false)}
        value={filters}
        visible={sheet}
      />

      {catalog.isPending ? (
        <View style={{ gap: spacing.xl }}>
          <RoutineCardSkeleton />
          <RoutineCardSkeleton />
        </View>
      ) : catalog.isError && !catalog.data ? (
        <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      ) : cards.length === 0 ? (
        <EmptyState
          icon="albums-outline"
          message={EMPTY_COPY[emptyKey]?.message ?? ''}
          title={EMPTY_COPY[emptyKey]?.title ?? 'Sin rutinas'}
        >
          {searching ? <Button label="Limpiar búsqueda" onPress={() => setSearch('')} variant="ghost" /> : null}
          {tab === 'public' && hasActiveFilters(applied) ? (
            <Button
              label="Limpiar filtros"
              onPress={() => {
                setFilters(emptyCatalogFilters);
                setSearch('');
              }}
              variant="ghost"
            />
          ) : null}
          {tab === 'mine' && !searching ? (
            <Button label="Crear rutina" onPress={() => router.push('/routines/new')} variant="secondary" />
          ) : null}
          {tab === 'public' && !hasActiveFilters(applied) ? (
            <Button label="Ir a Mis rutinas" onPress={() => setTab('mine')} variant="ghost" />
          ) : null}
        </EmptyState>
      ) : (
        <View style={{ gap: spacing.lg }}>
          {catalog.isError ? (
            <Text
              accessibilityRole="alert"
              style={{ color: colors.warning, fontSize: fontSizes.sm }}
              testID="offline-notice"
            >
              Sin conexión. Mostramos lo último que cargó.
            </Text>
          ) : null}
          {sections.map((section) => (
            <View key={section.key} style={{ gap: spacing.md }}>
              {section.title ? (
                <AppText accessibilityRole="header" tone="secondary" variant="subhead">
                  {section.title}
                </AppText>
              ) : null}
              {section.cards.map((card, index) =>
                section.key === 'invitations' ? (
                  <InvitationCard card={card} key={card.id} onAccepted={open} />
                ) : (
                  // Entrada en cascada, una vez y solo las primeras: guía el ojo
                  // hacia abajo cuando llega la lista; las de «Ver más» ya no esperan.
                  <EnterUp index={index} key={card.id}>
                    <RoutineCardView card={card} />
                  </EnterUp>
                ),
              )}
            </View>
          ))}
          {catalog.hasNextPage ? (
            <Button
              label="Ver más rutinas"
              loading={catalog.isFetchingNextPage}
              onPress={() => void catalog.fetchNextPage()}
              variant="ghost"
            />
          ) : null}
        </View>
      )}
    </ScrollScreen>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { HeartPulse, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Section } from '@/shared/components/mobile/section';
import { ButtonLink } from '@/shared/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { RoutineImportDialog } from '@/features/training/components/routine-import-dialog';
import { DownloadProgressDialog } from '@/features/routine-progress-export/components/download-progress-dialog';
import { WeekPlan } from '@/features/training/components/week-plan';
import { trainingService } from '@/features/training/services/training-service';
import { ProgramCards } from '@/features/programs/components/program-cards';
import { routineV2Keys } from '@/features/routines-v2/keys';
import { sharingService } from '@/features/routines-v2/services';
import { catalogTabs, type CatalogTab } from '../catalog-state';
import { useCatalogState } from '../hooks';
import { CatalogFilters } from './catalog-filters';
import { CatalogList } from './catalog-list';

const TAB_LABELS: Record<CatalogTab, string> = {
  mias: 'Mis rutinas',
  comunidad: 'Comunidad',
};

/**
 * Pestaña Rutinas con la experiencia nueva (RF-01): programas activos en filas
 * compactas, pestañas Mis rutinas (creadas, compartidas conmigo y oficiales REPP
 * como sección) y Comunidad (lo público), y filtros. Mismo modelo que el móvil.
 * Repi vive en Perfil: aquí un nudge de «qué toca hoy» tapaba la lista.
 */
export function RoutinesCatalogPage() {
  const router = useRouter();
  const { state, searchText, setSearchText, update, clear } = useCatalogState();
  const assignments = useQuery({
    queryKey: ['routines', 'assignments', 'me'],
    queryFn: trainingService.myAssignments,
  });
  const invitations = useQuery({
    queryKey: routineV2Keys.invitations,
    queryFn: () => sharingService.myInvitations('PENDING'),
  });
  const pendingCount = invitations.data?.length ?? 0;

  return (
    <div className="mx-auto grid w-full max-w-[560px] grid-cols-[minmax(0,1fr)] gap-5 sm:max-w-none">
      <PageHeader
        actions={
          // Cuatro acciones. En móvil una sola fila que se desliza (la principal,
          // «Nueva rutina», va primero). En escritorio una sola fila alineada con el
          // título y la principal al final; en tablet pueden pasar a dos filas.
          <div
            className="nav-scroll flex min-w-0 max-w-full items-center gap-2 overflow-x-auto p-1 -m-1 max-sm:pr-8 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] max-sm:[&>*]:!h-10 max-sm:[&>*]:!text-sm [&>*]:shrink-0 sm:flex-wrap sm:justify-end sm:overflow-visible lg:flex-nowrap"
            data-tutorial-id="routines:actions"
          >
            <ButtonLink href="/cardio/new" variant="secondary">
              <HeartPulse aria-hidden className="size-4" />
              Plan de cardio
            </ButtonLink>
            <RoutineImportDialog />
            <DownloadProgressDialog />
            <ButtonLink className="order-first shrink-0 sm:order-none" href="/routines/new" variant="primary">
              <Plus aria-hidden className="size-4" />
              Nueva rutina
            </ButtonLink>
          </div>
        }
        title="Rutinas"
        tutorialId="page:routines"
      />
      {/* Mismo orden que el móvil: primero «Tu semana», luego los programas activos. */}
      {/* Como el móvil: sin nada asignado no hay semana que enseñar (y un «Hoy: descanso»
          desmentía a Repi, que con la semana vacía cuenta cualquier día como día de entreno). */}
      {assignments.data?.length ? (
        <Section title="Tu semana">
          <WeekPlan assignments={assignments.data} onPickRoutine={(id) => router.push(`/routines/${id}`)} />
        </Section>
      ) : null}

      <ProgramCards />

      <Tabs onValueChange={(value) => update({ tab: value as CatalogTab })} value={state.tab}>
        <TabsList aria-label="Tipos de rutinas">
          {catalogTabs.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {TAB_LABELS[tab]}
              {tab === 'mias' && pendingCount > 0 ? (
                <>
                  <span
                    aria-hidden
                    className="ml-2 inline-grid min-w-5 place-items-center rounded-full bg-[var(--volt)] px-1.5 text-[11px] font-bold text-[var(--accent-contrast)]"
                  >
                    {pendingCount}
                  </span>
                  <span className="sr-only">
                    , {pendingCount} {pendingCount === 1 ? 'invitación pendiente' : 'invitaciones pendientes'}
                  </span>
                </>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        {catalogTabs.map((tab) => (
          <TabsContent className="grid gap-4 pt-4" key={tab} value={tab}>
            <CatalogFilters
              onChange={update}
              onClear={clear}
              onSearchText={setSearchText}
              searchText={searchText}
              state={state}
            />
            <CatalogList onClearFilters={clear} state={state} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

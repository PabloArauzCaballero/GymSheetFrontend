'use client';

import { useQuery } from '@tanstack/react-query';
import { Ellipsis, HeartPulse, Plus } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Section } from '@/shared/components/mobile/section';
import { Button, ButtonLink } from '@/shared/components/ui/button';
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
  const [moreOpen, setMoreOpen] = useState(false);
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
          // Cuatro acciones. En móvil solo «Nueva rutina» y «Más» (que despliega las otras
          // tres bajo el título, sin quitar altura a la lista cuando está cerrado). Desde
          // `sm` todo en una fila, con la principal al final.
          <div
            className="flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:justify-end lg:flex-nowrap"
            data-tutorial-id="routines:actions"
          >
            <div
              className={`${moreOpen ? 'flex' : 'hidden'} min-w-0 max-w-full flex-wrap items-center gap-2 max-sm:order-last max-sm:basis-full sm:flex sm:justify-end lg:flex-nowrap [&>*]:shrink-0`}
              id="routines-more-actions"
            >
              <ButtonLink href="/cardio/new" variant="secondary">
                <HeartPulse aria-hidden className="size-4" />
                Plan de cardio
              </ButtonLink>
              <RoutineImportDialog />
              <DownloadProgressDialog />
            </div>
            <Button
              aria-controls="routines-more-actions"
              aria-expanded={moreOpen}
              aria-label={moreOpen ? 'Ocultar acciones' : 'Más acciones'}
              className="sm:hidden"
              onClick={() => setMoreOpen((value) => !value)}
              variant="secondary"
            >
              <Ellipsis aria-hidden className="size-4" />
              Más
            </Button>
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

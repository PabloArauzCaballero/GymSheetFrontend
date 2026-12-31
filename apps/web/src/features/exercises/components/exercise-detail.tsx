'use client';

import { exerciseOriginLabel, exerciseStatusLabel, exerciseTypeLabel } from '@/features/exercises/origin-labels';
import { bodyPartLabelEs, exerciseGroupLabelEs, muscleLabelEs, selectExerciseMediaCredits, selectExerciseVideo } from '@gymsheet/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Dumbbell, Heart, Pencil, Play, Target, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { confirm, notify } from '@/shared/notifications';
import { exerciseService } from '@/features/exercises/services/exercise-service';
import { ExerciseMediaCredits } from './exercise-media-credits';
import { ExerciseMediaManager } from '@/features/exercises/components/exercise-media-manager';
import { ExerciseSocial } from '@/features/exercises/components/exercise-social';
import { ExerciseMuscles } from '@/features/anatomy/components/exercise-muscles';
import { profileService } from '@/features/profile/services/profile-service';
import type { UserRole } from '@/shared/api/contracts';
import { queryKeys } from '@/shared/api/query-keys';
import { ErrorPanel } from '@/shared/components/feedback/error-panel';
import {
  SkeletonDetail,
  SkeletonPageHeader,
  SkeletonScreen,
} from '@/shared/components/feedback/skeleton';
import { Badge } from '@/shared/components/ui/badge';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { ExerciseVideoCard } from '@/features/exercises/components/youtube-player';
import { DomainImage } from '@/shared/components/media/domain-image';
/**
 * Cuando la ficha se abre desde el asistente de rutinas, el botón fijo inferior
 * añade (o quita) el ejercicio del día que se edita y «Volver» regresa al asistente.
 */
export type DetailPick = { added: boolean; onToggle: () => void; backHref: string };

export function ExerciseDetail({
  id,
  currentUserId,
  role,
  pick,
}: Readonly<{ id: string; currentUserId: string; role: UserRole; pick?: DetailPick }>) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const exercise = useQuery({ queryKey: ['exercise', id], queryFn: () => exerciseService.get(id) });
  const favorites = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: exerciseService.listFavorites,
  });
  const favorite = favorites.data?.some((item) => item.ejercicio.id === id) ?? false;
  /**
   * El género decide qué cuerpo se enseña. Misma clave de caché que el resto de
   * la web (`['user','me']`), así que esto no añade una petición: reutiliza la
   * que ya hizo la pantalla de perfil o el registro de series.
   */
  const account = useQuery({ queryKey: ['user', 'me'], queryFn: profileService.getUser });
  const toggle = useMutation({
    mutationFn: () =>
      favorite ? exerciseService.removeFavorite(id) : exerciseService.addFavorite(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      notify.success('Frecuentes actualizados.');
    },
    onError: (error: Error) => notify.error(error),
  });
  const inactivate = useMutation({
    mutationFn: () => exerciseService.inactivatePersonal(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['exercises'] });
      notify.success('Ejercicio personal inactivado.');
      router.replace('/exercises');
    },
    onError: (error: Error) => notify.error(error),
  });

  if (exercise.isLoading) {
    return (
      <SkeletonScreen className="gap-8" label="Cargando el ejercicio">
        <SkeletonPageHeader withActions />
        <SkeletonDetail />
      </SkeletonScreen>
    );
  }
  if (exercise.isError || !exercise.data) {
    return (
      <ErrorPanel
        message={exercise.error?.message ?? 'Ejercicio no encontrado.'}
        onRetry={() => exercise.refetch()}
      />
    );
  }
  const item = exercise.data;
  const ownsPersonalExercise =
    item.tipoEjercicio === 'PERSONAL' && item.createdByUsuarioId === currentUserId;
  const canManageMedia =
    ownsPersonalExercise || (item.tipoEjercicio === 'GLOBAL' && role === 'SYSTEM_ADMIN');
  const originLabel = exerciseOriginLabel(item.dataSource);
  const media = item.media.find((entry) => entry.isPrimary) ?? item.media[0];
  const video = selectExerciseVideo(item.media, account.data?.genero ?? null);
  const instructions =
    item.instructions['es-BO'] ?? item.instructions.es ?? Object.values(item.instructions)[0];
  const steps =
    item.instructionSteps['es-BO'] ??
    item.instructionSteps.es ??
    Object.values(item.instructionSteps)[0] ??
    [];

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ButtonLink href={pick?.backHref ?? '/exercises'} variant="ghost">
          <ArrowLeft className="size-4" />
          Volver
        </ButtonLink>
        <div className="flex flex-wrap gap-2">
          {ownsPersonalExercise && !pick ? (
            <ButtonLink href={`/exercises/${id}/edit`}>
              <Pencil className="size-4" />
              Editar
            </ButtonLink>
          ) : null}
          {ownsPersonalExercise && !pick ? (
            <Button
              loading={inactivate.isPending}
              onClick={async () => {
                const result = await confirm({
                  title: 'Inactivar ejercicio',
                  message:
                    'El registro se conserva para auditoría y deja de estar disponible para nuevas sesiones.',
                  severity: 'danger',
                  confirmLabel: 'Inactivar',
                });
                if (result.confirmed) inactivate.mutate();
              }}
              variant="danger"
            >
              <Trash2 className="size-4" />
              Inactivar
            </Button>
          ) : null}
          {pick ? null : (
            <Button
              loading={toggle.isPending}
              onClick={() => toggle.mutate()}
              variant={favorite ? 'primary' : 'secondary'}
            >
              <Heart className="size-4" fill={favorite ? 'currentColor' : 'none'} />
              {favorite ? 'Frecuente' : 'Agregar a frecuentes'}
            </Button>
          )}
        </div>
      </div>
      <section className="grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
        <div className="panel overflow-hidden">
          <div className="grid aspect-video place-items-center border-b border-[var(--border-subtle)] bg-[var(--surface-low)]">
            {video ? (
              /* Sin `autoPlay`: la reproducción la pide quien mira. Eso respeta
                 «reducir movimiento» sin ramas extra y evita gastar 1,9 MB de
                 datos móviles a quien solo venía a leer la técnica.
                 `preload="none"` deja la ficha en el póster (0,12 MB) hasta que
                 se pulsa play; el navegador elige WebM o MP4 entre las fuentes. */
              <video
                aria-label={video.altText}
                className="size-full object-cover"
                controls
                key={video.sources[0]?.url}
                loop
                muted
                playsInline
                poster={video.poster ?? undefined}
                preload="none"
              >
                {video.sources.map((source) => (
                  <source key={source.url} src={source.url} type={source.mimeType} />
                ))}
              </video>
            ) : media && ['IMAGE', 'GIF'].includes(media.mediaType) ? (
              <DomainImage
                key={media.id}
                alt={media.altText}
                className="size-full object-cover"
                fallbackSrc={media.thumbnailUrl}
                src={media.url}
              />
            ) : (
              <Dumbbell className="size-14 text-[var(--text-disabled)]" />
            )}
          </div>
          <ExerciseMediaCredits credits={selectExerciseMediaCredits(item.media)} />
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">{exerciseStatusLabel(item.estado)}</Badge>
              <Badge tone={item.tipoEjercicio === 'PERSONAL' ? 'info' : 'neutral'}>
                {exerciseTypeLabel(item.tipoEjercicio)}
              </Badge>
            </div>
            <p className="data-label mt-7 text-[var(--text-muted)]">{exerciseGroupLabelEs(item.grupoMuscular)}</p>
            <h1 className="mt-3 break-words text-3xl font-semibold tracking-[-0.02em] sm:text-5xl">
              {item.nombre}
            </h1>
            <div className="mt-6">
              <ExerciseSocial exercise={item} />
            </div>
            <p className="mt-5 max-w-3xl text-base leading-8 text-[var(--text-muted)]">
              {item.descripcion ?? 'Sin descripción adicional.'}
            </p>
            {originLabel ? (
              <p className="mt-4 text-xs text-[var(--text-muted)]">Origen: {originLabel}</p>
            ) : null}
          </div>
        </div>
        <div className="grid content-start gap-5">
          <Card>
            <CardHeader title="Objetivo técnico" />
            <CardContent className="grid gap-4">
              <div className="flex items-center gap-3">
                <Target className="size-5 text-[var(--accent-ink)]" />
                <div>
                  <p className="text-sm font-semibold">{muscleLabelEs(item.targetMuscle) || 'No especificado'}</p>
                  <p className="text-xs text-[var(--text-muted)]">Músculo objetivo</p>
                </div>
              </div>
              <div className="border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-muted)]">
                <p>
                  Parte corporal: <span className="text-[var(--text)]">{bodyPartLabelEs(item.bodyPart) || '—'}</span>
                </p>
                <p className="mt-2">
                  Sinergista: <span className="text-[var(--text)]">{exerciseGroupLabelEs(item.synergistMuscleGroup) || '—'}</span>
                </p>
              </div>
            </CardContent>
          </Card>
          {pick ? null : <ExerciseMuscles exerciseId={item.id} />}
          <Card>
            <CardHeader title="Equipamiento" />
            <CardContent>
              {item.equipment.length ? (
                <div className="flex flex-wrap gap-2">
                  {item.equipment.map((entry) => (
                    <Badge key={entry.id}>{entry.nombre}</Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">Sin equipamiento asociado.</p>
              )}
            </CardContent>
          </Card>
          {pick ? null : (
            <ButtonLink href={`/workouts/new?exerciseId=${item.id}`} size="lg" variant="primary">
              <Play className="size-4" />
              Usar en una sesión
            </ButtonLink>
          )}
        </div>
      </section>
      {item.videos?.length ? <ExerciseVideoCard exerciseName={item.nombreEs ?? item.nombre} videos={item.videos} /> : null}
      <section className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Instrucciones" />
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-7 text-[var(--text-muted)]">
              {instructions ?? 'No hay instrucciones registradas.'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Secuencia" />
          <CardContent>
            {steps.length ? (
              <ol className="grid gap-4">
                {steps.map((step, index) => (
                  <li className="flex gap-4 text-sm leading-7" key={`${index}-${step}`}>
                    <span className="data-value grid size-7 shrink-0 place-items-center rounded-[4px] bg-[var(--surface-high)] text-[var(--accent-ink)]">
                      {index + 1}
                    </span>
                    <span className="text-[var(--text-muted)]">{step}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No hay pasos registrados.</p>
            )}
          </CardContent>
        </Card>
      </section>
      {canManageMedia && !pick ? <ExerciseMediaManager exerciseId={item.id} media={item.media} /> : null}
      {pick ? (
        <div
          aria-label="Acciones del asistente"
          className="sticky bottom-0 z-30 rounded-t-[var(--radius-lg)] border border-b-0 border-[var(--border-subtle)] bg-[var(--surface-low)] px-4 py-3"
          role="region"
        >
          <div className="flex justify-end">
            <Button onClick={pick.onToggle} size="lg" variant={pick.added ? 'secondary' : 'primary'}>
              {pick.added ? 'Quitar de la rutina' : 'Añadir a la rutina'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

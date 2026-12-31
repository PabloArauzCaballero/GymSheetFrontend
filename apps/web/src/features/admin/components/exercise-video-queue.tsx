'use client';

import { youtubeCreditText, youtubeEmbedUrl, youtubeLanguageNotice } from '@gymsheet/domain';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, X } from 'lucide-react';
import { useState } from 'react';
import { exerciseVideoAdminService } from '@/features/admin/services/exercise-video-admin-service';
import type { ExerciseVideoReview, ExerciseVideoStatus } from '@/shared/api/contracts';
import { EmptyState } from '@/shared/components/feedback/empty-state';
import { ErrorPanel } from '@/shared/components/feedback/error-panel';
import { LoadingPanel } from '@/shared/components/feedback/loading-panel';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';
import { Segmented } from '@/shared/components/ui/segmented';
import { confirm, notify } from '@/shared/notifications';

const STATUS_OPTIONS = [
  { value: 'PROPOSED', label: 'Pendientes' },
  { value: 'APPROVED', label: 'Aprobados' },
  { value: 'REJECTED', label: 'Rechazados' },
  { value: 'BROKEN', label: 'Caídos' },
] as const satisfies readonly { value: ExerciseVideoStatus; label: string }[];

const EMPTY_COPY: Record<ExerciseVideoStatus, string> = {
  PROPOSED: 'No hay vídeos esperando revisión.',
  APPROVED: 'Aún no hay vídeos aprobados.',
  REJECTED: 'No hay vídeos rechazados.',
  BROKEN: 'Ningún vídeo aprobado ha dejado de reproducirse.',
};

/**
 * Cola de revisión de vídeos de YouTube (F5). Nada se muestra en las apps hasta
 * que alguien lo aprueba aquí: se ve el vídeo incrustado, el canal que recibirá
 * el crédito y el idioma. Aprobar es la única acción primaria de cada fila.
 */
export function ExerciseVideoQueue() {
  const [status, setStatus] = useState<ExerciseVideoStatus>('PROPOSED');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const queue = useInfiniteQuery({
    queryKey: ['admin', 'exercise-videos', status],
    queryFn: ({ pageParam }) => exerciseVideoAdminService.list(status, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'exercise-videos'] });
  const approve = useMutation({
    mutationFn: (id: string) => exerciseVideoAdminService.approve(id),
    onSuccess: async () => {
      await refresh();
      notify.success('Vídeo aprobado.');
    },
    onError: (error: Error) => notify.error(error),
  });
  const reject = useMutation({
    mutationFn: (id: string) => exerciseVideoAdminService.reject(id),
    onSuccess: async () => {
      await refresh();
      notify.success('Vídeo rechazado.');
    },
    onError: (error: Error) => notify.error(error),
  });
  const items = queue.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Card>
      <CardHeader
        action={<Segmented label="Estado" onChange={setStatus} options={STATUS_OPTIONS} value={status} />}
        description="Vídeos propuestos para los ejercicios. Se publican con crédito al canal solo cuando los apruebas."
        title="Vídeos de YouTube"
      />
      <CardContent className="grid gap-0 p-0">
        {queue.isLoading ? (
          <div className="p-5">
            <LoadingPanel rows={3} />
          </div>
        ) : queue.isError ? (
          <div className="p-5">
            <ErrorPanel message={queue.error.message} onRetry={() => queue.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState description={EMPTY_COPY[status]} title="Sin vídeos" />
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {items.map((item) => (
              <QueueRow
                busy={(approve.isPending && approve.variables === item.id) || (reject.isPending && reject.variables === item.id)}
                item={item}
                key={item.id}
                onApprove={() => approve.mutate(item.id)}
                onPreview={() => setPreviewId((current) => (current === item.id ? null : item.id))}
                onReject={async () => {
                  const result = await confirm({
                    title: 'Rechazar vídeo',
                    message: `«${item.title ?? item.videoId}» no se mostrará en «${item.exerciseName ?? 'el ejercicio'}».`,
                    severity: 'warning',
                    confirmLabel: 'Rechazar',
                  });
                  if (result.confirmed) reject.mutate(item.id);
                }}
                previewing={previewId === item.id}
              />
            ))}
          </ul>
        )}
        {queue.hasNextPage ? (
          <div className="flex justify-center border-t border-[var(--border-subtle)] p-4">
            <Button loading={queue.isFetchingNextPage} onClick={() => queue.fetchNextPage()} variant="ghost">
              Ver más
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function QueueRow({
  item,
  previewing,
  busy,
  onPreview,
  onApprove,
  onReject,
}: Readonly<{
  item: ExerciseVideoReview;
  previewing: boolean;
  busy: boolean;
  onPreview: () => void;
  onApprove: () => void;
  onReject: () => void;
}>) {
  const notice = youtubeLanguageNotice(item);
  const embed = previewing ? youtubeEmbedUrl(item, { origin: typeof window === 'undefined' ? null : window.location.origin }) : null;
  const pending = item.status === 'PROPOSED';
  return (
    <li className="grid gap-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{item.exerciseName ?? 'Ejercicio sin nombre'}</p>
          <p className="mt-1 break-words text-sm text-[var(--text-muted)]">{item.title ?? item.videoId}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <a className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-[var(--text)]" href={item.channelUrl} rel="noopener noreferrer" target="_blank">
              {youtubeCreditText(item)} <ExternalLink aria-hidden className="size-3" />
            </a>
            <Badge>{item.language === 'es' ? 'Español' : 'Inglés'}</Badge>
            {notice ? <span>Se mostrará con el aviso «{notice}».</span> : null}
            {item.status === 'BROKEN' ? <Badge tone="danger">No se reproduce</Badge> : null}
            {item.status === 'REJECTED' && item.rejectedReason ? <span>Motivo: {item.rejectedReason}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button aria-expanded={previewing} onClick={onPreview} variant="ghost">
            {previewing ? 'Ocultar vista previa' : 'Vista previa'}
          </Button>
          {item.status !== 'REJECTED' ? (
            <Button aria-label={`Rechazar vídeo de ${item.exerciseName ?? item.videoId}`} disabled={busy} onClick={onReject} variant="ghost">
              <X aria-hidden className="size-4" />
              Rechazar
            </Button>
          ) : null}
          {pending || item.status === 'REJECTED' || item.status === 'BROKEN' ? (
            <Button aria-label={`Aprobar vídeo de ${item.exerciseName ?? item.videoId}`} loading={busy} onClick={onApprove} variant="secondary">
              <Check aria-hidden className="size-4" />
              Aprobar
            </Button>
          ) : null}
        </div>
      </div>
      {embed ? (
        <iframe
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="aspect-video w-full max-w-2xl rounded-[var(--radius-md)] border-0 bg-black"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={embed}
          title={`Vista previa: ${item.title ?? item.videoId}`}
        />
      ) : null}
    </li>
  );
}

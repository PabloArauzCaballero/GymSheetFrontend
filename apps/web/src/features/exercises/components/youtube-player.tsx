'use client';

import {
  isYoutubeUnplayableError,
  nextYoutubeVideoIndex,
  orderExerciseVideos,
  youtubeCreditText,
  youtubeEmbedUrl,
  youtubeLanguageNotice,
  youtubePlayerTitle,
  youtubeWatchUrl,
} from '@gymsheet/domain';
import { ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type SyntheticEvent } from 'react';
import type { ExerciseVideo } from '@/shared/api/contracts';
import { Card, CardContent, CardHeader } from '@/shared/components/ui/card';

const subscribeNever = () => () => undefined;

/**
 * Reproductor de los vídeos tutoriales de YouTube de un ejercicio.
 *
 * Cumple las condiciones de YouTube: el iframe oficial en el dominio de
 * privacidad mejorada y sin tocar, sin reproducción automática, sin nada encima
 * y con el crédito al canal debajo, enlazado. Si YouTube avisa de un error de
 * incrustación (100/101/150/153) pasa al siguiente vídeo del ejercicio.
 */
export function YoutubePlayer({
  exerciseName,
  videos,
}: Readonly<{ exerciseName: string; videos: readonly ExerciseVideo[] }>) {
  const ordered = useMemo(() => orderExerciseVideos(videos), [videos]);
  const [index, setIndex] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  // El origen solo existe en el navegador: se lee tras montar para que servidor
  // y cliente pinten lo mismo y el iframe no recargue al cambiar su `src`.
  const origin = useSyncExternalStore(subscribeNever, () => window.location.origin, () => null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const video = ordered[index];
  const listen = (event: SyntheticEvent<HTMLIFrameElement>) => {
    // Sin este saludo YouTube no envía sus eventos (errores incluidos) a la página.
    event.currentTarget.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), 'https://www.youtube-nocookie.com');
  };

  // El iframe avisa de sus errores con `postMessage` (enablejsapi=1) cuando le llegamos a hablar.
  useEffect(() => {
    if (!video) return undefined;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://www.youtube-nocookie.com') return;
      // Solo hace caso al iframe de este reproductor, no a otro de la página.
      if (event.source !== iframeRef.current?.contentWindow) return;
      let data: unknown = event.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      const message = data as { event?: string; info?: unknown } | null;
      if (message?.event !== 'onError' || typeof message.info !== 'number') return;
      if (!isYoutubeUnplayableError(message.info)) return;
      const next = nextYoutubeVideoIndex(index, ordered.length);
      if (next === null) setExhausted(true);
      else setIndex(next);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [index, ordered.length, video]);

  const src = video && origin ? youtubeEmbedUrl(video, { origin }) : null;
  if (!video) return null;
  const notice = youtubeLanguageNotice(video);
  const watchUrl = youtubeWatchUrl(video);

  return (
    <section aria-label="Vídeo tutorial" className="grid gap-2">
      {exhausted ? (
        <div className="grid aspect-video place-items-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-low)] p-6 text-center text-sm text-[var(--text-muted)]">
          <div className="grid gap-3">
            <p>Este vídeo no se puede ver aquí.</p>
            {watchUrl ? (
              <a className="inline-flex items-center justify-center gap-1.5 font-medium text-[var(--text)] underline underline-offset-4" href={watchUrl} rel="noopener noreferrer" target="_blank">
                Verlo en YouTube <ExternalLink aria-hidden className="size-3.5" />
              </a>
            ) : null}
          </div>
        </div>
      ) : src ? (
        <iframe
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="aspect-video w-full rounded-[var(--radius-md)] border-0 bg-black"
          key={video.videoId}
          loading="lazy"
          onLoad={listen}
          ref={iframeRef}
          referrerPolicy="strict-origin-when-cross-origin"
          src={src}
          title={youtubePlayerTitle(exerciseName)}
        />
      ) : (
        <div aria-hidden className="aspect-video w-full rounded-[var(--radius-md)] bg-[var(--surface-low)]" />
      )}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
        <a className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-[var(--text)]" href={video.channelUrl} rel="noopener noreferrer" target="_blank">
          {youtubeCreditText(video)}
        </a>
        {notice ? <span className="rounded-full bg-[var(--surface-high)] px-2 py-0.5 text-[var(--text)]">{notice}</span> : null}
      </p>
    </section>
  );
}

/** La tarjeta de la ficha: título y reproductor centrado. */
export function ExerciseVideoCard({
  exerciseName,
  videos,
}: Readonly<{ exerciseName: string; videos: readonly ExerciseVideo[] }>) {
  return (
    <Card>
      <CardHeader title="Vídeo tutorial" />
      <CardContent>
        <div className="mx-auto max-w-3xl">
          <YoutubePlayer exerciseName={exerciseName} key={videos.map((video) => video.videoId).join(',')} videos={videos} />
        </div>
      </CardContent>
    </Card>
  );
}

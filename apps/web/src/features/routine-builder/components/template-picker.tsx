'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { templateCopyErrorMessage } from '@gymsheet/hooks';
import type { RoutineRecommendation } from '@gymsheet/types';
import { recommendationService, sharingService } from '@/features/routines-v2/services';
import { Button, ButtonLink } from '@/shared/components/ui/button';

const TEMPLATE_LIMIT = 3;

function Card({
  item,
  busy,
  onUse,
}: Readonly<{ item: RoutineRecommendation; busy: boolean; onUse: () => void }>) {
  const { rutina, motivo } = item;
  const meta = [
    `${rutina.diasPorSemana} ${rutina.diasPorSemana === 1 ? 'día' : 'días'} por semana`,
    rutina.ejerciciosTotal ? `${rutina.ejerciciosTotal} ejercicios` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <li className="grid gap-3 rounded-[var(--radius-xl)] bg-[var(--surface-low)] p-4">
      <div className="grid gap-1">
        <h2 className="text-[17px] font-semibold">{rutina.nombre}</h2>
        <p className="text-[13px] text-[var(--text-muted)]">{meta}</p>
        {motivo ? <p className="text-[13px] text-[var(--text-muted)]">{motivo}</p> : null}
      </div>
      <Button
        aria-label={`Usar ${rutina.nombre} como base`}
        disabled={busy}
        onClick={onUse}
        variant="secondary"
      >
        Usar como base
      </Button>
    </li>
  );
}

/**
 * «Elegir plantilla»: las recomendaciones de `GET /routines/recommended` como
 * tarjetas. «Usar como base» copia la rutina (queda tuya y editable) y abre su
 * detalle. Sin recomendaciones el camino no queda muerto: ofrece «La armo yo».
 */
export function TemplatePicker() {
  const router = useRouter();
  const query = useQuery({
    queryKey: ['routines', 'recommended', TEMPLATE_LIMIT],
    queryFn: () => recommendationService.recommended(TEMPLATE_LIMIT),
    staleTime: 5 * 60 * 1000,
  });
  const copy = useMutation({
    mutationFn: (id: string) => sharingService.copy(id),
    onError: () => {
      inFlight.current = false;
    },
    onSuccess: (routine) => router.push(`/routines/${routine.id}`),
  });
  // Un segundo toque antes del re-render no debe crear otra copia.
  const inFlight = useRef(false);
  const items = query.data ?? [];

  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <ButtonLink href="/routines/new" variant="ghost">
          <ArrowLeft className="size-4" />
          Volver
        </ButtonLink>
      </div>
      <header className="grid gap-2">
        <h1 className="display-title">Elegir plantilla</h1>
        <p className="text-[15px] text-[var(--text-muted)]">
          Parte de una rutina ya hecha y cámbiala a tu gusto.
        </p>
      </header>
      {query.isPending ? (
        <p aria-live="polite" className="py-12 text-center text-[15px] text-[var(--text-muted)]">
          Buscando plantillas para ti…
        </p>
      ) : query.isError ? (
        <div className="grid gap-3" role="alert">
          <p className="text-[15px]">No pudimos cargar las plantillas. Revisa tu conexión.</p>
          <Button onClick={() => void query.refetch()} variant="secondary">
            Reintentar
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="grid gap-3">
          <p className="text-[15px] text-[var(--text-muted)]">
            Todavía no tenemos plantillas para recomendarte. Puedes armar la rutina tú.
          </p>
          <ButtonLink href="/routines/new/nombre" variant="secondary">
            La armo yo
          </ButtonLink>
        </div>
      ) : (
        <ul className="grid gap-3">
          {items.map((item) => (
            <Card
              busy={copy.isPending || copy.isSuccess}
              item={item}
              key={item.rutina.id}
              onUse={() => {
                if (inFlight.current) return;
                inFlight.current = true;
                copy.mutate(item.rutina.id);
              }}
            />
          ))}
        </ul>
      )}
      <div aria-live="polite" className="min-h-5">
        {copy.isError ? (
          <p className="text-[13px] text-[var(--danger-text)]" role="alert">
            {templateCopyErrorMessage(copy.error)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

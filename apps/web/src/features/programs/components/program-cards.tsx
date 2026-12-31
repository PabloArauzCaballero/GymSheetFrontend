'use client';

import { useQuery } from '@tanstack/react-query';
import { programKeys } from '@/features/routines-v2/keys';
import { cardioService, programService } from '@/features/routines-v2/services';
import { ProgramCard } from './program-card';

/**
 * Los programas activos de Rutinas, en un solo panel de filas compactas: fuerza
 * arriba y cardio debajo.
 * Si no hay ninguno (o la consulta falla) no pinta nada: el catálogo no depende de esto.
 */
export function ProgramCards() {
  const active = useQuery({ queryKey: programKeys.active, queryFn: programService.active });
  const cardioId = active.data?.cardio?.cardioPlanId ?? null;
  const plans = useQuery({
    queryKey: programKeys.cardioPlans,
    queryFn: cardioService.listPlans,
    enabled: cardioId !== null,
  });
  const { cardio } = active.data ?? { cardio: null };
  const fuerza = active.data?.fuerza ?? active.data?.pendienteDecision ?? null;
  if (!fuerza && !cardio) return null;
  return (
    <section aria-label="Tus programas activos" className="panel grid grid-cols-[minmax(0,1fr)] divide-y divide-[var(--border-subtle)] overflow-hidden p-0">
      {fuerza ? <ProgramCard program={fuerza} /> : null}
      {cardio ? (
        <ProgramCard cardioPlan={plans.data?.find((plan) => plan.id === cardioId) ?? null} program={cardio} />
      ) : null}
    </section>
  );
}

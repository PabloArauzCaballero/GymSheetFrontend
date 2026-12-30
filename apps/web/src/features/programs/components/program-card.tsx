import { ChevronRight, Dumbbell, HeartPulse } from 'lucide-react';
import Link from 'next/link';
import { isProgramFinished, shortWeekLabel } from '@gymsheet/hooks';
import type { CardioPlan, Program } from '@gymsheet/types';
import { hasMultiplier, modeLabel, multiplierLabel, nextMultiplierHint, weekLabel } from '../labels';

/**
 * El programa activo en Rutinas como una fila de una línea (~56 px): icono 32 ·
 * título · chip «Sem 3/5» o «Terminó» · chevron. Es un enlace a la ficha del
 * programa, que es también donde se cierra si ya terminó (CloseProgram). El detalle que antes ocupaba una
 * tarjeta entera —modo, semana completa, sesiones de la semana— sigue en la
 * ficha del programa y, aquí, en el texto para lectores de pantalla.
 */
export function ProgramCard({
  program,
  cardioPlan,
}: Readonly<{ program: Program; cardioPlan?: CardioPlan | null }>) {
  const isCardio = program.carril === 'CARDIO';
  const title = isCardio ? (cardioPlan?.nombre ?? 'Plan de cardio') : (program.rutinaNombre ?? 'Programa');
  const Icon = isCardio ? HeartPulse : Dumbbell;
  const over = !isCardio && isProgramFinished(program);
  // El multiplicador (RF-14) es el único dato destacado de la fila: viaja en el chip.
  const bonus = !isCardio && !over && hasMultiplier(program);
  const chip = over ? 'Terminó' : bonus ? `${shortWeekLabel(program)} · ${multiplierLabel(program.multiplicador)}` : shortWeekLabel(program);
  return (
    <Link
      className="tap flex h-14 min-w-0 items-center gap-3 px-4 transition-colors duration-[var(--dur-2)] hover:bg-[var(--surface-high)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--volt)] motion-reduce:transition-none"
      data-testid={`program-card-${isCardio ? 'cardio' : 'fuerza'}`}
      href={`/programs/${program.id}`}
    >
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[var(--surface-highest)] text-[var(--text-muted)]"
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{title}</span>
      <span
        aria-hidden
        className={`shrink-0 rounded-full bg-[var(--surface-highest)] px-2 py-0.5 text-xs font-semibold tabular-nums ${over ? 'text-[var(--warning)]' : 'text-[var(--text-muted)]'}`}
      >
        {chip}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-[var(--text-muted)]" />
      <span className="sr-only">
        {isCardio ? 'Plan de cardio' : `Programa de pesas, ${modeLabel(program.modo)}`}.{' '}
        {over ? 'Terminó, decide qué sigue.' : `${weekLabel(program)}.`}
        {over
          ? ''
          : ` ${program.sesionesHechasSemana} de ${program.sesionesPlanSemana} ${program.sesionesPlanSemana === 1 ? 'sesión' : 'sesiones'} esta semana.`}
        {bonus ? ` Multiplicador ${multiplierLabel(program.multiplicador)}. ${nextMultiplierHint(program)}` : ''}
      </span>
    </Link>
  );
}

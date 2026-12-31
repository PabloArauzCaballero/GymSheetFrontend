/**
 * «¿Qué sigue?» al terminar un programa (RF-19). Una sola fuente del texto y de la
 * cuenta para móvil y web: antes cada plataforma tenía sus literales y contaba una
 * semana sin cerrar (`cumplida: null`) como fallida, de ahí «0 / 5» en un programa
 * que el sistema aún no había cerrado.
 */
import type { CloseAction } from '@gymsheet/types';

type ProgramCloseWeek = { cumplida: boolean | null };
type ProgramCloseGoal = { alcanzadaEn: string | null; marcaMetaKg: number | null };

export type ProgramCloseSummary = {
  /** Semanas que el sistema ya cerró (cumplidas o no). */
  closedWeeks: number;
  doneWeeks: number;
  /** Semanas sin cerrar: no cuentan a favor ni en contra. */
  pendingWeeks: number;
  goalsTotal: number;
  goalsReached: number;
  /** Hubo algo que conservar: una semana cumplida o una meta lograda. */
  progressed: boolean;
};

export function summarizeProgramClose(
  weeks: readonly ProgramCloseWeek[],
  goals: readonly ProgramCloseGoal[],
): ProgramCloseSummary {
  const closedWeeks = weeks.filter((week) => week.cumplida !== null).length;
  const doneWeeks = weeks.filter((week) => week.cumplida === true).length;
  const tracked = goals.filter((goal) => goal.marcaMetaKg !== null);
  const goalsReached = tracked.filter((goal) => goal.alcanzadaEn !== null).length;
  return {
    closedWeeks,
    doneWeeks,
    pendingWeeks: weeks.length - closedWeeks,
    goalsTotal: tracked.length,
    goalsReached,
    progressed: doneWeeks > 0 || goalsReached > 0,
  };
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** «Cumpliste 4 de 5 semanas» o, si aún no hay semanas cerradas, un texto neutro. */
export function programCloseLede(summary: ProgramCloseSummary): string {
  if (summary.closedWeeks === 0) return 'Tus sesiones y tus marcas se conservan.';
  if (summary.doneWeeks === 0) return `Cerramos ${plural(summary.closedWeeks, 'semana', 'semanas')}. Puedes empezar de nuevo cuando quieras.`;
  return `Cumpliste ${summary.doneWeeks} de ${plural(summary.closedWeeks, 'semana', 'semanas')}.`;
}

/** Valor de la ficha de semanas: «4 de 5», o «—» si ninguna está cerrada. */
export function programCloseWeeksValue(summary: ProgramCloseSummary): string {
  return summary.closedWeeks === 0 ? '—' : `${summary.doneWeeks} de ${summary.closedWeeks}`;
}

/** Nota bajo la ficha cuando hay semanas por cerrar; `null` si no hace falta. */
export function programClosePendingNote(summary: ProgramCloseSummary): string | null {
  if (summary.pendingWeeks === 0) return null;
  return summary.pendingWeeks === 1
    ? '1 semana pendiente de cerrar; no se tiene en cuenta.'
    : `${summary.pendingWeeks} semanas pendientes de cerrar; no se tienen en cuenta.`;
}

export type ProgramCloseOption = { action: CloseAction; label: string; hint: string };

/** La acción principal: repetir solo si hubo progreso que llevarse; si no, empezar de nuevo. */
export function programClosePrimaryOption(summary: ProgramCloseSummary): ProgramCloseOption {
  return summary.progressed
    ? {
        action: 'REPEAT',
        label: 'Repetir con las cargas nuevas',
        hint: 'Otro programa igual, partiendo de las cargas que ya alcanzaste.',
      }
    : {
        action: 'REPEAT',
        label: 'Empezar de nuevo',
        hint: 'Otro programa con la misma rutina y tus cargas de siempre.',
      };
}

export const PROGRAM_CLOSE_COPY = {
  title: '¿Qué sigue?',
  chooseOther: { action: 'CHOOSE_OTHER', label: 'Elegir otra rutina', hint: 'Cierra este programa y te llevamos al catálogo para elegir otra.' },
  stop: { action: 'STOP', label: 'Terminar programa', hint: 'Sin programa de pesas por ahora. Tu cardio, si lo tienes, sigue.' },
  stopConfirm: {
    title: '¿Terminar este programa?',
    body: 'Te quedas sin programa de pesas por ahora. Tus puntos y tus marcas se conservan, y tu cardio sigue.',
    confirm: 'Terminar programa',
    cancel: 'Mejor no',
  },
  busy: {
    REPEAT: 'Preparando tu programa…',
    CHOOSE_OTHER: 'Cerrando el programa…',
    STOP: 'Terminando…',
  } satisfies Record<CloseAction, string>,
  done: {
    REPEAT: 'Programa nuevo listo con tus cargas actuales.',
    CHOOSE_OTHER: null,
    STOP: 'Programa terminado. Tu cardio sigue activo.',
  } satisfies Record<CloseAction, string | null>,
  errorFallback: 'No pudimos cerrar el programa. Inténtalo de nuevo.',
} as const;

/** Etiqueta del botón: la acción en curso conserva su texto, con el gerundio. */
export function programCloseButtonLabel(action: CloseAction, label: string, busy: CloseAction | null): string {
  return busy === action ? PROGRAM_CLOSE_COPY.busy[action] : label;
}

/**
 * El cierre automático dejó el programa en `FINISHED/COMPLETED` y el usuario aún no
 * decidió: «¿Qué sigue?» sigue disponible. Al decidir, el backend cambia el motivo.
 */
export function isAwaitingDecision(program: { estado: string; motivoCierre: string | null }): boolean {
  return program.estado === 'FINISHED' && program.motivoCierre === 'COMPLETED';
}

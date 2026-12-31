import type { RoutineProposal } from '@gymsheet/routine-engine';
import { createEmptyDraft, createDraftExercise, type DraftDay, type RoutineDraft } from './model';

/** Zona del cuerpo (vocabulario del catálogo) de cada músculo del motor. */
const ZONE_OF_MUSCLE: Record<string, string> = {
  chest: 'chest',
  back: 'back',
  shoulders: 'shoulders',
  biceps: 'upper arms',
  triceps: 'upper arms',
  quads: 'upper legs',
  hamstrings: 'upper legs',
  glutes: 'glutes',
  calves: 'lower legs',
  core: 'waist',
};

/**
 * Convierte la propuesta de Repi en el borrador del asistente: el mismo que
 * usa «La armo yo», así que la revisión, el guardado y los avisos de calidad
 * funcionan igual. Los ejercicios de la propuesta deben traer el id real del
 * catálogo (pool del backend).
 */
export function proposalToDraft(proposal: RoutineProposal): RoutineDraft {
  const empty = createEmptyDraft();
  const dias: DraftDay[] = [...proposal.days]
    .sort((a, b) => a.weekday - b.weekday)
    .map((day) => ({
      diaSemana: day.weekday,
      nombre: day.label.slice(0, 60),
      ejercicios: day.exercises.map((item) => ({
        ...createDraftExercise(
          {
            id: item.exerciseId,
            nombre: item.name,
            nombreEs: item.nameEs,
            grupoMuscular: item.primary,
            bodyPart: ZONE_OF_MUSCLE[item.primary] ?? null,
          },
          proposal.goal,
        ),
        seriesObjetivo: item.sets,
        repsMin: item.repsMin,
        repsMax: item.repsMax,
        rirObjetivo: item.rir,
        descansoSeg: item.restSec,
      })),
    }));
  return {
    ...empty,
    nombre: proposal.name,
    descripcion: 'Armada por Repi según tu objetivo, tu nivel y tu tiempo.',
    objetivo: proposal.goal,
    duracion: { unidad: 'semanas', cantidad: proposal.weeks },
    progresion: { activa: proposal.progression.active, descargaCada: proposal.progression.deloadEvery },
    dias,
  };
}

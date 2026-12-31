import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '@gymsheet/schemas';

const base = {
  id: '0190e2cb-a6d4-7ec3-8f91-a6c735631501',
  nombre: 'Sentadilla',
  grupoMuscular: 'LEGS',
  descripcion: null,
  tipoEjercicio: 'GLOBAL',
  createdByUsuarioId: null,
  estado: 'ACTIVO',
  dataSource: 'CUSTOM',
  category: null,
  bodyPart: null,
  requiredEquipment: null,
  targetMuscle: null,
  synergistMuscleGroup: null,
  secondaryMuscles: [],
  instructions: {},
  instructionSteps: {},
  metadata: {},
  equipment: [],
  media: [],
};

describe('contrato del detalle con videos', () => {
  it('un servidor anterior (sin videos) sigue parseando', () => {
    expect(exerciseSchema.parse(base).videos).toBeUndefined();
  });

  it('descarta el vídeo malformado sin tumbar la ficha', () => {
    const parsed = exerciseSchema.parse({
      ...base,
      videos: [
        { id: 'a', videoId: 'dQw4w9WgXcQ', language: 'es', channelName: 'C', channelUrl: 'https://www.youtube.com/@c' },
        { id: 'b', videoId: 'corto', language: 'es', channelName: 'C', channelUrl: 'https://www.youtube.com/@c' },
        { id: 'c', videoId: 'dQw4w9WgXcQ', language: 'fr', channelName: 'C', channelUrl: 'https://www.youtube.com/@c' },
      ],
    });
    expect(parsed.videos?.map((v) => v.id)).toEqual(['a']);
  });
});

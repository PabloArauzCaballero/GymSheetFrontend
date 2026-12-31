import { z } from 'zod';
import { apiRequest } from '@/shared/api/api-client';
import type {
  Equipment,
  Exercise,
  ExerciseMedia,
  FavoriteExercise,
  Page,
} from '@/shared/api/contracts';
import {
  enginePoolSchema,
  equipmentSchema,
  exerciseMediaSchema,
  exerciseSchema,
  exerciseTaxonomySchema,
  favoriteExerciseSchema,
  pageSchema,
} from '@/shared/api/schemas';

export type ExerciseFilters = {
  page?: number;
  pageSize?: number;
  search?: string;
  grupoMuscular?: string;
  equipoId?: string;
  bodyPart?: string;
  targetMuscle?: string;
  /** Sólo los favoritos de quien pregunta (privados). */
  favoritos?: boolean;
  /** `catalogo`: imagen primero y luego por nombre (el catálogo completo en reposo). */
  orden?: 'catalogo';
  dataSource?: 'CUSTOM' | 'EXERCISES_DATASET';
};

export type ExerciseInput = {
  nombre: string;
  /**
   * Opcional cuando se envía `muscleCode`: el servidor lo toma de la taxonomía,
   * que es más fiable que lo que se teclee aquí.
   */
  grupoMuscular?: string;
  /**
   * Código canónico del músculo entrenado. Con esto el servidor deduce la
   * máquina desde el catálogo real y clasifica el ejercicio solo.
   */
  muscleCode?: string;
  /** Etiqueta elegida entre las que propone el servidor. Ausente = la más habitual. */
  equipmentLabel?: string;
  descripcion?: string | null;
  equipoIds?: string[];
  bodyPart?: string | null;
  targetMuscle?: string | null;
  synergistMuscleGroup?: string | null;
  secondaryMuscles?: string[];
  instructions?: Record<string, string>;
  instructionSteps?: Record<string, string[]>;
  metadata?: Record<string, unknown>;
};

function queryString(filters: ExerciseFilters) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  return query.toString();
}

export const exerciseService = {
  list: (filters: ExerciseFilters) =>
    apiRequest<Page<Exercise>>(`/exercises?${queryString(filters)}`, pageSchema(exerciseSchema)),
  get: (id: string) => apiRequest<Exercise>(`/exercises/${id}`, exerciseSchema),
  /** Zonas del cuerpo con sus músculos y cuántos ejercicios tiene cada uno. */
  taxonomy: () => apiRequest('/exercises/taxonomy', exerciseTaxonomySchema),
  /** Pool curado del motor de rutinas de Repi: ejercicios con sus rasgos y el id del catálogo. */
  enginePool: () => apiRequest('/exercises/engine-pool', enginePoolSchema),
  createPersonal: (input: ExerciseInput) =>
    apiRequest<Exercise>('/exercises/personal', exerciseSchema, { method: 'POST', body: input }),
  updatePersonal: (id: string, input: Partial<ExerciseInput>) =>
    apiRequest<Exercise>(`/exercises/${id}`, exerciseSchema, { method: 'PATCH', body: input }),
  inactivatePersonal: (id: string) =>
    apiRequest<Exercise>(`/exercises/${id}`, exerciseSchema, { method: 'DELETE' }),

  addMedia: (
    exerciseId: string,
    input: {
      mediaType: 'IMAGE' | 'GIF' | 'VIDEO';
      provider: 'EXTERNAL_URL';
      url: string;
      thumbnailUrl?: string | null;
      mimeType?: string | null;
      altText: string;
      isPrimary?: boolean;
      sortOrder?: number;
      metadata?: Record<string, unknown>;
    },
  ) =>
    apiRequest<ExerciseMedia>(`/exercises/${exerciseId}/media`, exerciseMediaSchema, {
      method: 'POST',
      body: input,
    }),
  removeMedia: (mediaId: string) =>
    apiRequest(`/exercise-media/${mediaId}`, z.object({ deleted: z.literal(true) }), {
      method: 'DELETE',
    }),
  listEquipment: () => apiRequest<Equipment[]>('/equipment', z.array(equipmentSchema)),
  listFavorites: () =>
    apiRequest<FavoriteExercise[]>('/user-exercises', z.array(favoriteExerciseSchema)),
  addFavorite: (id: string) =>
    apiRequest(`/user-exercises/${id}`, z.record(z.string(), z.unknown()), { method: 'POST' }),
  removeFavorite: (id: string) =>
    apiRequest(`/user-exercises/${id}`, z.object({ deleted: z.literal(true) }), {
      method: 'DELETE',
    }),
};

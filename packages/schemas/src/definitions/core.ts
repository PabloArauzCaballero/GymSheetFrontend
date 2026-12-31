import { z } from 'zod';
import { consoleLogger } from '@gymsheet/observability';
import { equipmentStatuses, equipmentTypes, trainingGoals, userRoles } from '@gymsheet/types';

export const problemSchema = z.object({
  /** Código estable de dominio (`ROUTINE_HAS_NO_DAYS`…). */
  code: z.string().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
  type: z.string().optional(),
  title: z.string().optional(),
  status: z.number().optional(),
  detail: z.string().optional(),
  instance: z.string().optional(),
  requestId: z.string().optional(),
  error: z.object({ message: z.string().optional() }).optional(),
  /** Per-field messages of a 400 (the backend's flattened Zod issues). */
  issues: z
    .object({ fieldErrors: z.record(z.string(), z.array(z.string()).optional()).optional() })
    .optional(),
});

/**
 * Géneros que reconoce la cuenta. El tipo lo declara `@gymsheet/types`, que es
 * donde viven los contratos; aquí solo se necesita la tupla para el `z.enum`.
 */
export const userGenders = ['MALE', 'FEMALE', 'UNSPECIFIED'] as const;

export const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  nombreCompleto: z.string(),
  rol: z.enum(userRoles),
  estado: z.enum(['ACTIVO', 'INACTIVO']).optional(),
  fechaRegistro: z.string().optional(),
  /** Gimnasio de la cuenta; el cliente pinta su marca a partir de esto. */
  tenantId: z.string().nullable().optional(),
  /** Nulo = no se ha preguntado. Ver `userGenders`. */
  genero: z.enum(userGenders).nullable().optional(),
  /** Cuánto suma cada chip rápido al registrar una serie. 2.5 por defecto. */
  pesoIncrementoKg: z.number().positive().optional(),
});

export const sessionPrincipalSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(userRoles),
  nombreCompleto: z.string().optional(),
  /**
   * Gimnasio al que pertenece la cuenta. Opcional y nulable: una instalación de
   * un solo gimnasio no lo necesita, y el cliente cae entonces en la identidad
   * de referencia en vez de quedarse sin interfaz.
   */
  tenantId: z.string().nullable().optional(),
  /** Whether the account proved its mailbox (franja 3). Absent from older backends. */
  emailVerified: z.boolean().optional(),
  /** Person or business (ADR-0020). Absent from older backends: `accountKindOf` derives it from the role. */
  accountKind: z.enum(['PERSON', 'BUSINESS']).optional(),
  /** The listing of a business account (`GET /auth/me`); null for a person. */
  businessEntityId: z.string().uuid().nullable().optional(),
});

export const profileSchema = z.object({
  id: z.string().uuid(),
  usuarioId: z.string().uuid(),
  edad: z.number().int().nullable(),
  // Opcional: un backend anterior a la migración no la envía.
  fechaNacimiento: z.string().nullable().optional(),
  pesoKg: z.number(),
  estaturaCm: z.number().int(),
  objetivo: z.enum(trainingGoals),
  fechaActualizacion: z.string().optional(),
});

/** Una foto de la galería de perfil. Hasta seis por cuenta. */
export const profilePhotoSchema = z.object({
  id: z.string().uuid(),
  url: z.string(),
  posicion: z.number().int(),
  fechaCreacion: z.string(),
});

export const onboardingSchema = z.object({
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'REQUIRES_UPDATE']),
  currentStep: z.number().int().min(1).max(5),
  completedSteps: z.array(z.number().int()),
  /** Datos opcionales para Repi (F3): un backend viejo no los envía. */
  sessionMinutes: z.number().int().nullable().optional(),
  limitations: z.array(z.string()).nullable().optional(),
  focusMuscles: z.array(z.string()).nullable().optional(),
  sport: z.string().nullable().optional(),
  daysAvailable: z.array(z.number().int()).nullable().optional(),
  /** Optional "Conocer" step; never blocks COMPLETED. Absent from older backends. */
  socialStep: z.enum(['PENDING', 'DONE', 'SKIPPED']).optional(),
  version: z.number().int(),
  primaryGoal: z
    .enum([
      'GAIN_MUSCLE',
      'LOSE_FAT',
      'IMPROVE_STRENGTH',
      'IMPROVE_ENDURANCE',
      'MAINTAIN_FITNESS',
      'GENERAL_HEALTH',
      'SPORT_PERFORMANCE',
    ])
    .nullable(),
  experienceLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).nullable(),
  weeklyFrequency: z.number().int().nullable(),
  trainingLocation: z.enum(['GYM', 'HOME', 'OUTDOORS', 'MIXED']).nullable(),
  availableEquipment: z.array(z.string()),
  trainingPreferences: z.array(z.string()),
  physicalConsiderations: z.string().nullable(),
  weightUnit: z.enum(['KG', 'LB']),
  heightUnit: z.enum(['CM', 'IN']),
  height: z.number().nullable(),
  consentHealth: z.boolean(),
  consentData: z.boolean(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  missingFields: z.array(z.string()),
  profileComplete: z.boolean(),
});

export const bodyMeasurementSchema = z.object({
  id: z.string().uuid(),
  weight: z.number(),
  unit: z.enum(['KG', 'LB']),
  measuredOn: z.string(),
  source: z.enum(['ONBOARDING', 'PROFILE', 'USER', 'ADMIN']),
  createdAt: z.string(),
});

export const equipmentSchema = z
  .object({
    id: z.string().uuid(),
    nombre: z.string(),
    tipo: z.enum(equipmentTypes),
    descripcion: z.string().nullable(),
    estado: z.enum(equipmentStatuses),
  })
  .passthrough();

export const exerciseMediaSchema = z
  .object({
    id: z.string().uuid(),
    mediaType: z.enum(['IMAGE', 'GIF', 'VIDEO']),
    provider: z.enum(['EXTERNAL_URL', 'CLOUDINARY', 'S3', 'LOCAL']),
    externalId: z.string().nullable(),
    url: z.string().url(),
    thumbnailUrl: z.string().url().nullable(),
    mimeType: z.string().nullable(),
    width: z.number().int().nullable(),
    height: z.number().int().nullable(),
    altText: z.string(),
    attribution: z.string().nullable(),
    license: z.string().nullable(),
    isPrimary: z.boolean(),
    sortOrder: z.number().int(),
    status: z.enum(['ACTIVE', 'INACTIVE']),
    /**
     * Datos del render: `variant` (hombre/mujer/neutro) es lo que decide qué
     * demostración ve cada perfil. Llegaba por `passthrough`, sin tipo, así que
     * la app tenía que hacer aserciones para leerlo.
     */
    metadata: z.record(z.string(), z.unknown()).default({}),
  })
  .passthrough();

export type ExerciseMediaItem = z.infer<typeof exerciseMediaSchema>;

/**
 * Medios de un ejercicio, tolerantes por elemento: un medio que no encaja en
 * `exerciseMediaSchema` (p. ej. un `provider` desconocido) se descarta y se
 * avisa por el logger, en vez de tumbar con «Respuesta no válida» la rutina y
 * la página entera que lo contienen. Cada medio que queda sigue validado
 * estrictamente; si lo que llega no es una lista, sí es un error. El aviso
 * lleva solo recuentos y la ruta/código del fallo, nunca URLs ni textos.
 */
export const exerciseMediaListSchema = z.array(z.unknown()).transform((items): ExerciseMediaItem[] => {
  const kept: ExerciseMediaItem[] = [];
  const issues: Array<{ index: number; path: string; code: string }> = [];
  items.forEach((item, index) => {
    const parsed = exerciseMediaSchema.safeParse(item);
    if (parsed.success) kept.push(parsed.data);
    else for (const issue of parsed.error.issues) issues.push({ index, path: issue.path.join('.'), code: issue.code });
  });
  if (kept.length < items.length) {
    consoleLogger.warn('schema.exercise_media_dropped', { dropped: items.length - kept.length, kept: kept.length, issues });
  }
  return kept;
});

/** Id de YouTube: 11 caracteres de `[A-Za-z0-9_-]`. Nada más llega a una URL de incrustación. */
const youtubeVideoId = z.string().regex(/^[A-Za-z0-9_-]{11}$/u);

export const exerciseVideoSchema = z
  .object({
    id: z.string(),
    videoId: youtubeVideoId,
    language: z.enum(['es', 'en']),
    title: z.string().nullable().default(null),
    channelName: z.string(),
    // Solo https: el enlace de crédito se abre fuera de la app.
    channelUrl: z.string().url().refine((value) => value.startsWith('https://'), 'https requerido'),
    startSeconds: z.number().int().nullable().default(null),
    endSeconds: z.number().int().nullable().default(null),
  })
  .passthrough();

/**
 * Vídeos de un ejercicio, tolerantes por elemento (como `exerciseMediaListSchema`):
 * un vídeo con forma inesperada se descarta en silencio en vez de tumbar la ficha.
 */
export const exerciseVideoListSchema = z.array(z.unknown()).transform((items) => {
  const kept: Array<z.infer<typeof exerciseVideoSchema>> = [];
  for (const item of items) {
    const parsed = exerciseVideoSchema.safeParse(item);
    if (parsed.success) kept.push(parsed.data);
  }
  return kept;
});

export const ratingSummarySchema = z.object({
  promedio: z.number().nullable(),
  total: z.number().int(),
});

/**
 * Identificador con forma de UUID, sin exigir versión ni variante.
 *
 * Zod 4 valida RFC 9562 de verdad (`z.string().uuid()` rechaza
 * `00000000-0000-0000-0000-0000000000e2`), mientras que el backend valida con
 * Zod 3, que sólo mira la forma. Los ejercicios de la siembra de demostración
 * llevan ids así, y con la validación estricta una sola fila rota la página
 * entera del catálogo con «Respuesta no válida».
 */
const uuidShape = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu);

export const exerciseSchema = z
  .object({
    id: uuidShape,
    nombre: z.string(),
    /** Nombre revisado en español (C3.b); la interfaz muestra `nombreEs ?? nombre`. */
    nombreEs: z.string().nullable().optional(),
    /** Su lámina (o el póster de su vídeo), ya resuelta por el servidor. Aditivo. */
    imagenUrl: z.string().nullable().optional(),
    grupoMuscular: z.string(),
    descripcion: z.string().nullable(),
    tipoEjercicio: z.enum(['GLOBAL', 'PERSONAL']),
    createdByUsuarioId: z.string().uuid().nullable(),
    estado: z.enum(['ACTIVO', 'INACTIVO']),
    dataSource: z.enum(['CUSTOM', 'EXERCISES_DATASET']),
    category: z.string().nullable(),
    bodyPart: z.string().nullable(),
    requiredEquipment: z.string().nullable(),
    targetMuscle: z.string().nullable(),
    synergistMuscleGroup: z.string().nullable(),
    secondaryMuscles: z.array(z.string()),
    instructions: z.record(z.string(), z.string()),
    instructionSteps: z.record(z.string(), z.array(z.string())),
    metadata: z.record(z.string(), z.unknown()),
    equipment: z.array(equipmentSchema),
    media: exerciseMediaListSchema,
    videos: exerciseVideoListSchema.optional(),
    meGustaTotal: z.number().int().default(0),
    valoracion: ratingSummarySchema.default({ promedio: null, total: 0 }),
    estadoModeracion: z.string().default('VISIBLE'),
    meGusta: z.boolean().optional(),
    esFavorito: z.boolean().optional(),
  })
  .passthrough();

export const favoriteExerciseSchema = z.object({
  id: z.string().uuid(),
  fechaSeleccion: z.string(),
  ejercicio: exerciseSchema,
});

export function pageSchema<T extends z.ZodType>(itemSchema: T) {
  return z.object({
    items: z.array(itemSchema),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  });
}

/**
 * Página del buscador de ejercicios (`GET /exercises?search=`). Además de la
 * página de siempre trae la corrección («¿Quisiste decir sentadilla?») y lo que
 * el servidor entendió. Opcionales: un servidor anterior no los manda.
 */
export const exerciseSearchPageSchema = pageSchema(exerciseSchema).extend({
  sugerencia: z.string().nullable().optional(),
  consulta: z.string().nullable().optional(),
});
export type ExerciseSearchPage = z.infer<typeof exerciseSearchPageSchema>;

/** Atajos de la pantalla vacía del buscador (`GET /exercises/shortcuts`). */
export const exerciseShortcutsSchema = z.object({
  recientes: z.array(exerciseSchema).default([]),
  masUsados: z.array(exerciseSchema).default([]),
  populares: z.array(exerciseSchema).default([]),
});
export type ExerciseShortcuts = z.infer<typeof exerciseShortcutsSchema>;

/**
 * Zonas del cuerpo y, dentro de cada una, los músculos que entrenan, con
 * cuántos ejercicios tiene cada uno (`GET /exercises/taxonomy`). Alimenta la
 * navegación por zona del catálogo en web y móvil, así ninguna de las dos
 * arrastra una lista de músculos escrita a mano que se separe de los datos.
 *
 * `imageUrl` es una lámina representativa: las del dataset pintan en rojo el
 * músculo trabajado, de modo que identifican el grupo mejor que un icono.
 */
export const exerciseTaxonomySchema = z.array(
  z.object({
    bodyPart: z.string(),
    total: z.number().int(),
    imageUrl: z.string().nullable().default(null),
    muscles: z.array(
      z.object({
        targetMuscle: z.string(),
        total: z.number().int(),
        imageUrl: z.string().nullable().default(null),
      }),
    ),
  }),
);

export type ExerciseTaxonomy = z.infer<typeof exerciseTaxonomySchema>;

/**
 * Pool del motor de rutinas de Repi (`GET /exercises/engine-pool`). Deliberadamente
 * laxo: cada fila se valida y normaliza en `parseEnginePool`, que descarta lo
 * desconocido, para que un backend más nuevo no rompa una app instalada.
 */
export const enginePoolSchema = z.object({
  version: z.string(),
  exercises: z.array(z.record(z.string(), z.unknown())),
});

import type { EquipmentStatus, EquipmentType, TrainingGoal, UserRole } from './enums';

export type Page<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/**
 * Género declarado por la persona.
 *
 * `UNSPECIFIED` no es lo mismo que ausencia: significa «me lo preguntaron y
 * elijo no decirlo». Nulo es «todavía no se ha preguntado». Los dos llevan a la
 * rama neutra de la senda, pero solo el segundo justifica volver a preguntar.
 */
export type UserGender = 'MALE' | 'FEMALE' | 'UNSPECIFIED';

export type User = {
  id: string;
  email: string;
  nombreCompleto: string;
  rol: UserRole;
  estado?: 'ACTIVO' | 'INACTIVO';
  fechaRegistro?: string;
  /** Gimnasio de la cuenta; el cliente pinta su marca a partir de esto. */
  tenantId?: string | null;
  /** Nulo = no se ha preguntado. */
  genero?: UserGender | null;
  /** Cuánto suma cada chip rápido al registrar una serie. 2.5 por defecto. */
  pesoIncrementoKg?: number;
};

export type SessionPrincipal = {
  id: string;
  email: string;
  role: UserRole;
  nombreCompleto?: string;
  tenantId?: string | null;
  /** Whether the account proved its mailbox. Absent from older backends. */
  emailVerified?: boolean;
  /** Person or business (ADR-0020); absent from older backends, derive it from the role. */
  accountKind?: AccountKind;
  /** The business listing of a business account; null for a person. */
  businessEntityId?: string | null;
};

/** Which shell an account mounts: the person portal or the business portal (ADR-0020). */
export type AccountKind = 'PERSON' | 'BUSINESS';

export type Profile = {
  id: string;
  usuarioId: string;
  edad: number | null;
  /** `YYYY-MM-DD`. */
  fechaNacimiento?: string | null;
  pesoKg: number;
  estaturaCm: number;
  objetivo: TrainingGoal;
  fechaActualizacion?: string;
};

/** Una foto de la galería de perfil. Hasta seis por cuenta. */
export type ProfilePhoto = {
  id: string;
  url: string;
  posicion: number;
  fechaCreacion: string;
};

export const fitnessGoals = [
  'GAIN_MUSCLE',
  'LOSE_FAT',
  'IMPROVE_STRENGTH',
  'IMPROVE_ENDURANCE',
  'MAINTAIN_FITNESS',
  'GENERAL_HEALTH',
  'SPORT_PERFORMANCE',
] as const;
export type FitnessGoal = (typeof fitnessGoals)[number];
export type OnboardingState = {
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'REQUIRES_UPDATE';
  currentStep: number;
  completedSteps: number[];
  version: number;
  /** Datos opcionales para Repi (F3); ausentes en un backend anterior. */
  sessionMinutes?: number | null;
  limitations?: string[] | null;
  focusMuscles?: string[] | null;
  sport?: string | null;
  daysAvailable?: number[] | null;
  primaryGoal: FitnessGoal | null;
  experienceLevel: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | null;
  weeklyFrequency: number | null;
  trainingLocation: 'GYM' | 'HOME' | 'OUTDOORS' | 'MIXED' | null;
  availableEquipment: string[];
  trainingPreferences: string[];
  physicalConsiderations: string | null;
  weightUnit: 'KG' | 'LB';
  heightUnit: 'CM' | 'IN';
  height: number | null;
  consentHealth: boolean;
  consentData: boolean;
  startedAt: string | null;
  completedAt: string | null;
  missingFields: string[];
  profileComplete: boolean;
  /** Optional "Conocer" step; never blocks COMPLETED. Absent from older backends. */
  socialStep?: 'PENDING' | 'DONE' | 'SKIPPED';
};

export type BodyMeasurement = {
  id: string;
  weight: number;
  unit: 'KG' | 'LB';
  measuredOn: string;
  source: 'ONBOARDING' | 'PROFILE' | 'USER' | 'ADMIN';
  createdAt: string;
};

export type Equipment = {
  id: string;
  nombre: string;
  tipo: EquipmentType;
  descripcion: string | null;
  estado: EquipmentStatus;
  etiquetaActivo?: string | null;
  numeroSerie?: string | null;
  fabricante?: string | null;
  modelo?: string | null;
  adquiridoEl?: string | null;
};

export type ExerciseMedia = {
  id: string;
  mediaType: 'IMAGE' | 'GIF' | 'VIDEO';
  provider: 'EXTERNAL_URL' | 'CLOUDINARY' | 'S3' | 'LOCAL';
  externalId: string | null;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
  altText: string;
  attribution: string | null;
  license: string | null;
  isPrimary: boolean;
  sortOrder: number;
  status: 'ACTIVE' | 'INACTIVE';
  /** Datos del render; `variant` decide qué cuerpo se enseña a cada perfil. */
  metadata?: Record<string, unknown>;
};

/**
 * Vídeo tutorial de YouTube aprobado para un ejercicio (F5). Viene en el campo
 * opcional `videos` del detalle; el backend nunca lo mezcla con `media`, cuyos
 * enums `provider`/`status` son cerrados en las apps instaladas.
 */
export type ExerciseVideo = {
  id: string;
  /** Id de YouTube de 11 caracteres. */
  videoId: string;
  language: 'es' | 'en';
  title: string | null;
  /** Crédito obligatorio: «Vídeo de <canal> en YouTube», con enlace al canal. */
  channelName: string;
  channelUrl: string;
  startSeconds: number | null;
  endSeconds: number | null;
};

export type ExerciseVideoStatus = 'PROPOSED' | 'APPROVED' | 'REJECTED' | 'BROKEN';

/** Fila de la cola de revisión del admin (`GET /admin/exercise-videos`). */
export type ExerciseVideoReview = ExerciseVideo & {
  exerciseId: string;
  exerciseName: string | null;
  status: ExerciseVideoStatus;
  priority: number;
  rejectedReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
};

export type ExerciseVideoReviewPage = { items: ExerciseVideoReview[]; nextCursor: string | null };

export type Exercise = {
  id: string;
  nombre: string;
  /** Nombre revisado en español (C3.b). La interfaz muestra `nombreEs ?? nombre`. */
  nombreEs?: string | null;
  /** Su lámina (o el póster de su vídeo), ya resuelta por el servidor. Puede no venir. */
  imagenUrl?: string | null;
  grupoMuscular: string;
  descripcion: string | null;
  tipoEjercicio: 'GLOBAL' | 'PERSONAL';
  createdByUsuarioId: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
  dataSource: 'CUSTOM' | 'EXERCISES_DATASET';
  category: string | null;
  bodyPart: string | null;
  requiredEquipment: string | null;
  targetMuscle: string | null;
  synergistMuscleGroup: string | null;
  secondaryMuscles: string[];
  instructions: Record<string, string>;
  instructionSteps: Record<string, string[]>;
  metadata: Record<string, unknown>;
  equipment: Equipment[];
  media: ExerciseMedia[];
  /** Vídeos de YouTube aprobados (español primero). Ausente si no hay o el servidor es anterior. */
  videos?: ExerciseVideo[];
  /** Me gusta públicos del ejercicio. */
  meGustaTotal: number;
  valoracion: RatingSummary;
  /** `VISIBLE` salvo que la moderación lo haya ocultado. */
  estadoModeracion: string;
  /** Lo que sabe quien mira (sólo en las lecturas del catálogo). */
  meGusta?: boolean;
  esFavorito?: boolean;
};

/** Promedio de estrellas y cuántas valoraciones lo componen. */
export type RatingSummary = { promedio: number | null; total: number };

export type FavoriteExercise = {
  id: string;
  fechaSeleccion: string;
  ejercicio: Exercise;
};

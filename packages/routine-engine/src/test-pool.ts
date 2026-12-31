import bundled from '../data/engine-pool.json';
import type { EnginePool, PoolExercise } from './types';

/**
 * Pool curado inicial (≈160 ejercicios con rasgos), el mismo que siembra el
 * backend. SOLO para pruebas (subpath `@gymsheet/routine-engine/test-pool`, no entra en el bundle de las apps). Copia del JSON del backend: si cambia allí, copiar aquí; para guardar una rutina hay
 * que usar el pool del backend (`GET /exercises/engine-pool`), cuyos `id` son
 * los del catálogo real.
 */
export const BUNDLED_POOL: EnginePool = {
  version: bundled.version,
  exercises: bundled.exercises as unknown as PoolExercise[],
};

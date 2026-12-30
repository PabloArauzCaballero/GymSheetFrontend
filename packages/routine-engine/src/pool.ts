import bundled from '../data/engine-pool.json';
import { MUSCLES, PATTERNS, type EnginePool, type Joint, type PoolExercise } from './types';

/**
 * Pool curado inicial (≈160 ejercicios con rasgos), el mismo que siembra el
 * backend. Sirve para pruebas y como referencia; para guardar una rutina hay
 * que usar el pool del backend (`GET /exercises/engine-pool`), cuyos `id` son
 * los del catálogo real.
 */
export const BUNDLED_POOL: EnginePool = {
  version: bundled.version,
  exercises: bundled.exercises as unknown as PoolExercise[],
};

const JOINT_KEYS: readonly Joint[] = ['knee', 'shoulder', 'lowBack', 'elbow', 'wrist', 'neck', 'hip'];

/**
 * Valida y normaliza una respuesta de pool: descarta filas con patrón o
 * músculo desconocidos (un backend más nuevo no rompe una app vieja).
 */
export function parseEnginePool(raw: unknown): EnginePool {
  const source = raw as { version?: unknown; exercises?: unknown } | null;
  const version = typeof source?.version === 'string' ? source.version : 'unknown';
  const rows = Array.isArray(source?.exercises) ? (source.exercises as Record<string, unknown>[]) : [];
  const exercises: PoolExercise[] = [];
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const pattern = row['pattern'];
    const primary = row['primary'];
    if (
      typeof row['id'] !== 'string' ||
      !(PATTERNS as readonly string[]).includes(pattern as string) ||
      !(MUSCLES as readonly string[]).includes(primary as string)
    ) {
      continue;
    }
    const stress: PoolExercise['stress'] = {};
    const rawStress = (row['stress'] ?? {}) as Record<string, unknown>;
    for (const joint of JOINT_KEYS) {
      const value = rawStress[joint];
      if (typeof value === 'number') stress[joint] = value;
    }
    exercises.push({
      id: row['id'],
      ...(typeof row['key'] === 'string' ? { key: row['key'] } : {}),
      name: String(row['name'] ?? ''),
      nameEs: String(row['nameEs'] ?? row['name'] ?? ''),
      pattern: pattern as PoolExercise['pattern'],
      primary: primary as PoolExercise['primary'],
      secondary: (Array.isArray(row['secondary']) ? row['secondary'] : []).filter((m): m is PoolExercise['primary'] =>
        (MUSCLES as readonly string[]).includes(m as string),
      ),
      mechanics: row['mechanics'] === 'isolation' ? 'isolation' : 'compound',
      equipment: Array.isArray(row['equipment']) ? (row['equipment'] as string[]) : [],
      difficulty: typeof row['difficulty'] === 'number' ? row['difficulty'] : 2,
      stress,
      unilateral: row['unilateral'] === true,
      tier: typeof row['tier'] === 'number' ? row['tier'] : 2,
    });
  }
  return { version, exercises };
}

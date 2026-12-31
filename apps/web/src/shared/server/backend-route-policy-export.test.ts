import { describe, expect, it } from 'vitest';
import { resolveAllowedBackendPath } from './backend-route-policy';

// Descargas de avance (paridad con el móvil): PDF del historial y progreso de rutinas.
const allowed: Array<[string[], string]> = [
  [['export', 'workout-history', 'pdf'], '/export/workout-history/pdf'],
  [['export', 'routine-progress'], '/export/routine-progress'],
  [['export', 'routine-progress', 'filter-options'], '/export/routine-progress/filter-options'],
];

// Las auditorías de descarga no se exponen al navegador.
const blocked: Array<[string[]]> = [
  [['export', 'routine-progress', 'audits']],
  [['export', 'workout-history', 'xlsx']],
];

describe('backend route policy: exports', () => {
  it.each(allowed)('allows %j', (parts, expected) => {
    expect(resolveAllowedBackendPath(parts)).toBe(expected);
  });

  it.each(blocked)('blocks %j', (parts) => {
    expect(resolveAllowedBackendPath(parts)).toBeNull();
  });
});

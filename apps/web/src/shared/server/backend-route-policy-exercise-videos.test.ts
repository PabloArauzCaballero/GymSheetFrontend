import { describe, expect, it } from 'vitest';
import { resolveAllowedBackendPath } from './backend-route-policy';

const id = '0190e2cb-a6d4-7ec3-8f91-a6c735631501';

// F5: cola de revisión de vídeos de YouTube (solo SYSTEM_ADMIN en el backend).
const allowed: Array<[string[], string]> = [
  [['admin', 'exercise-videos'], '/admin/exercise-videos'],
  [['admin', 'exercise-videos', id, 'approve'], `/admin/exercise-videos/${id}/approve`],
  [['admin', 'exercise-videos', id, 'reject'], `/admin/exercise-videos/${id}/reject`],
];

// Solo aprobar/rechazar sobre un UUID estricto; nada más.
const blocked: Array<[string[]]> = [
  [['admin', 'exercise-videos', 'not-a-uuid', 'approve']],
  [['admin', 'exercise-videos', id]],
  [['admin', 'exercise-videos', id, 'delete']],
];

describe('backend route policy: exercise videos', () => {
  it.each(allowed)('allows %j', (parts, expected) => {
    expect(resolveAllowedBackendPath(parts)).toBe(expected);
  });

  it.each(blocked)('blocks %j', (parts) => {
    expect(resolveAllowedBackendPath(parts)).toBeNull();
  });
});

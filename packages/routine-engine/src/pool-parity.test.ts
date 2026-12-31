import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('paridad del pool con el backend', () => {
  it('data/engine-pool.json coincide con el que siembra GymSheetBackend', () => {
    // Si cambias el pool aquí, cambia el mismo archivo y esta constante en
    // GymSheetBackend (src/modules/exercises/engine-pool.spec.ts).
    const raw = readFileSync(join(__dirname, '../data/engine-pool.json'), 'utf8').replace(/\r/g, '');
    expect(createHash('sha256').update(raw).digest('hex')).toBe(
      '9a3acab8f649fa3029f458b1dda8cbe5d218ad2d80b2c1d7c24a751530cb4818',
    );
  });
});

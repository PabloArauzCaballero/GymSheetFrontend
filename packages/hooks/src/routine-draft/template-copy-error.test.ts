import { describe, expect, it } from 'vitest';
import { templateCopyErrorMessage } from './template-copy-error';

describe('templateCopyErrorMessage', () => {
  it.each([
    [{ status: 429 }, 'demasiado rápido'],
    [{ status: 404 }, 'ya no está disponible'],
    [{ status: 403 }, 'No puedes copiar'],
    [{ status: 401 }, 'sesión expiró'],
    [{ status: 500 }, 'No pudimos copiar'],
    [new Error('x'), 'No pudimos copiar'],
    [null, 'No pudimos copiar'],
  ])('%j', (error, text) => expect(templateCopyErrorMessage(error)).toContain(text));
});

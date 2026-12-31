/** Mensaje en español para un fallo de «Usar como base» (copiar la plantilla). Acepta cualquier error con `status`/`code`. */
export function templateCopyErrorMessage(error: unknown): string {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  if (status === 429) return 'Estás copiando demasiado rápido. Espera un momento e inténtalo otra vez.';
  if (status === 404 || code === 'ROUTINE_NOT_FOUND') return 'Esa plantilla ya no está disponible. Elige otra.';
  if (status === 403) return 'No puedes copiar esta plantilla.';
  if (status === 401) return 'Tu sesión expiró. Entra de nuevo para copiar la plantilla.';
  return 'No pudimos copiar la plantilla. Inténtalo otra vez.';
}

/**
 * Punto de cierre del socket de chat sin dependencias: el cierre de sesión lo
 * llama sin importar el cliente de API (evita un ciclo auth-store ↔ servicios).
 */
let closer: (() => void) | null = null;

export function registerChatSocketCloser(close: (() => void) | null): void {
  closer = close;
}

/** Cierra el socket de la sesión actual; sin socket abierto no hace nada. */
export function closeChatSocket(): void {
  closer?.();
}

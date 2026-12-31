import { io, type Socket } from 'socket.io-client';
import { env } from '@/config/env';
import { chatService } from '@/api/services';
import { registerChatSocketCloser } from './chat-socket-registry';

/**
 * Un solo socket por sesión (M04): antes cada hilo abierto pedía su ticket por
 * REST, hacía el handshake y volvía a unirse a la sala, y cada conexión
 * disparaba presencia en el servidor. Ahora el socket se comparte entre los
 * hilos y solo cambian las salas (`conversation:join` / `conversation:leave`).
 *
 * Se cuenta quién lo usa; al quedar sin nadie se cierra tras una gracia corta,
 * para que entrar y salir de hilos seguidos no reconecte cada vez.
 */
export const CHAT_SOCKET_IDLE_CLOSE_MS = 60_000;

/** `env.apiUrl` incluye el prefijo de la API (`/api/v1`); el socket conecta contra el origen solo. */
function backendOrigin(): string {
  return new URL(env.apiUrl).origin;
}

let shared: Socket | null = null;
let holders = 0;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

function clearIdleTimer(): void {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
}

function createSocket(): Socket {
  // Autenticado con un boleto de un solo uso — igual que en la web: un único
  // camino de autenticación en el gateway. `auth` como función se re-ejecuta en
  // cada intento, incluidas las reconexiones automáticas de Socket.IO.
  return io(`${backendOrigin()}/chat`, {
    transports: ['websocket'],
    auth: (callback: (data: object) => void) => {
      chatService
        .issueSocketTicket()
        .then((ticket) => callback({ ticket: ticket.ticket }))
        .catch(() => callback({}));
    },
  });
}

/** Cierra el socket compartido ya (cierre de sesión): la siguiente persona no hereda conexión. */
export function closeSharedChatSocket(): void {
  clearIdleTimer();
  shared?.disconnect();
  shared = null;
}

registerChatSocketCloser(closeSharedChatSocket);

/** Toma el socket de la sesión (creándolo si hace falta). Cada `acquire` exige su `release`. */
export function acquireChatSocket(): { socket: Socket; release: () => void } {
  clearIdleTimer();
  if (!shared) shared = createSocket();
  const socket = shared;
  holders += 1;
  let released = false;
  return {
    socket,
    release: () => {
      if (released) return;
      released = true;
      holders = Math.max(0, holders - 1);
      if (holders > 0 || shared !== socket) return;
      clearIdleTimer();
      idleTimer = setTimeout(() => {
        if (holders === 0 && shared === socket) closeSharedChatSocket();
      }, CHAT_SOCKET_IDLE_CLOSE_MS);
    },
  };
}

/** Solo para pruebas. */
export function resetChatSocketSessionForTests(): void {
  closeSharedChatSocket();
  holders = 0;
}

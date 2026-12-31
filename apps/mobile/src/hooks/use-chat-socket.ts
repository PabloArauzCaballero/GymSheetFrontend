import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { messageSchema, type Message, type MessageReactionsUpdate } from '@gymsheet/schemas';
import { acquireChatSocket } from './chat-socket-session';
import type { MessageDeletedEvent } from './chat-message-deletion';
import { isForActiveConversation } from './chat-socket-routing';

export type ChatSocketConnectionState = 'connecting' | 'connected' | 'disconnected';

type JoinAck = { joined: boolean };
type LeaveAck = { left: boolean };
/** `message`: el servidor devuelve el mensaje guardado en el ack (sin esperar a `message:new`). */
type SendAck = { ok: boolean; error?: string; message?: Message };

/**
 * Cuánto se espera el ack del socket antes de pasar al REST. Socket.IO encola
 * los `emit` mientras no hay conexión y el ack podía no llegar nunca: el
 * mensaje se quedaba «enviando» indefinidamente. Con el `clientRequestId` el
 * REST es idempotente, así que si el socket también lo entrega no se duplica.
 */
export const SEND_ACK_TIMEOUT_MS = 5_000;
export type PresenceUpdate = { userId: string; online: boolean; lastSeenAt: string | null };
/** `userId` es quien entregó/leyó — el check de mis propios mensajes se pinta comparando contra esto. */
/** «Escribiendo…»: el servidor solo lo reenvía a la otra persona de la sala, nunca a quien escribe. */
export type TypingUpdate = { conversationId: string; userId: string; typing: boolean };
export type ChatSocketExtras = {
  onReaction?: (update: MessageReactionsUpdate) => void;
  onTyping?: (update: TypingUpdate) => void;
  /** No socket at all: a business account has no ticket (ADR-0023); sends go over REST and the thread polls. */
  disabled?: boolean;
};
export type ReceiptUpdate = { conversationId: string; userId: string; deliveredAt?: string; readAt?: string; readFrom?: string | null; settingsChanged?: boolean; conversationRevoked?: boolean };

/**
 * Engancha un hilo al socket único de la sesión (ver `chat-socket-session`):
 * cada hilo solo registra sus manejadores y se une/sale de su sala. El boleto y
 * el handshake se pagan una vez por sesión, no por hilo.
 */
export function useChatSocket(
  onMessage: (message: Message) => void,
  onPresence?: (presence: PresenceUpdate) => void,
  onReceipt?: (receipt: ReceiptUpdate) => void,
  onMessageDeleted?: (event: MessageDeletedEvent) => void,
  onMessageUpdated?: (message: Message) => void,
  extras?: ChatSocketExtras,
) {
  const socketRef = useRef<Socket | null>(null);
  const activeConversationRef = useRef<string | null>(null);
  const joinedConversationRef = useRef<string | null>(null);
  const onMessageRef = useRef(onMessage);
  const onPresenceRef = useRef(onPresence);
  const onReceiptRef = useRef(onReceipt);
  const onMessageDeletedRef = useRef(onMessageDeleted);
  const onMessageUpdatedRef = useRef(onMessageUpdated);
  const extrasRef = useRef(extras);
  const disabled = extras?.disabled === true;
  const [connectionState, setConnectionState] = useState<ChatSocketConnectionState>(disabled ? 'disconnected' : 'connecting');

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onPresenceRef.current = onPresence;
  }, [onPresence]);

  useEffect(() => {
    onReceiptRef.current = onReceipt;
  }, [onReceipt]);

  useEffect(() => {
    onMessageDeletedRef.current = onMessageDeleted;
  }, [onMessageDeleted]);

  useEffect(() => {
    onMessageUpdatedRef.current = onMessageUpdated;
  }, [onMessageUpdated]);

  useEffect(() => {
    extrasRef.current = extras;
  }, [extras]);

  useEffect(() => {
    if (disabled) return;
    const { socket, release } = acquireChatSocket();
    socketRef.current = socket;
    const handlers: Array<[string, (...args: never[]) => void]> = [];
    const listen = <T,>(event: string, handler: (payload: T) => void) => {
      socket.on(event, handler);
      handlers.push([event, handler as (...args: never[]) => void]);
    };
    // El socket puede venir ya conectado (lo abrió otro hilo): no esperar a un `connect` que no llegará.
    setConnectionState(socket.connected ? 'connected' : 'connecting');
    listen('connect', () => setConnectionState('connected'));
    listen('disconnect', () => {
      joinedConversationRef.current = null;
      setConnectionState('disconnected');
    });
    listen('message:new', (message: Message) => {
      if (isForActiveConversation(message, activeConversationRef.current)) onMessageRef.current(message);
    });
    listen('message:deleted', (event: MessageDeletedEvent) => {
      if (isForActiveConversation(event, activeConversationRef.current)) onMessageDeletedRef.current?.(event);
    });
    listen('message:updated', (message: Message) => {
      if (isForActiveConversation(message, activeConversationRef.current)) onMessageUpdatedRef.current?.(message);
    });
    listen('message:reaction', (update: MessageReactionsUpdate) => {
      if (isForActiveConversation(update, activeConversationRef.current)) extrasRef.current?.onReaction?.(update);
    });
    listen('typing:update', (update: TypingUpdate) => {
      if (isForActiveConversation(update, activeConversationRef.current)) extrasRef.current?.onTyping?.(update);
    });
    listen('presence:update', (presence: PresenceUpdate) => onPresenceRef.current?.(presence));
    listen('message:delivered', (receipt: { conversationId: string; userId: string; deliveredAt: string }) => {
      if (isForActiveConversation(receipt, activeConversationRef.current)) onReceiptRef.current?.(receipt);
    });
    listen('message:read', (receipt: { conversationId: string; userId: string; readAt: string; readFrom?: string | null }) => {
      if (isForActiveConversation(receipt, activeConversationRef.current)) onReceiptRef.current?.(receipt);
    });
    listen('read-receipts:changed', (receipt: { conversationId: string; userId: string; version?: number }) => {
      if (isForActiveConversation(receipt, activeConversationRef.current)) {
        onReceiptRef.current?.({ ...receipt, settingsChanged: true });
      }
    });
    listen('conversation:revoked', (event: { conversationId: string; byUserId: string }) => {
      if (isForActiveConversation(event, activeConversationRef.current)) {
        onReceiptRef.current?.({ conversationId: event.conversationId, userId: event.byUserId, conversationRevoked: true });
      }
    });

    return () => {
      const joinedConversationId = joinedConversationRef.current;
      if (joinedConversationId) {
        socket.emit('conversation:leave', { conversationId: joinedConversationId });
      }
      for (const [event, handler] of handlers) socket.off(event, handler as never);
      release();
      socketRef.current = null;
      activeConversationRef.current = null;
      joinedConversationRef.current = null;
    };
  }, [disabled]);

  const joinConversation = useCallback((conversationId: string): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve(false);
        return;
      }
      activeConversationRef.current = conversationId;
      socket.emit('conversation:join', { conversationId }, (ack: JoinAck) => {
        if (ack?.joined && activeConversationRef.current === conversationId && socketRef.current === socket) {
          joinedConversationRef.current = conversationId;
          resolve(true);
          return;
        }
        if (ack?.joined) {
          socket.emit('conversation:leave', { conversationId }, (_leaveAck: LeaveAck) => {
            if (socketRef.current === socket && joinedConversationRef.current === conversationId) {
              joinedConversationRef.current = null;
            }
          });
        }
        resolve(false);
      });
    });
  }, []);

  const leaveConversation = useCallback((conversationId: string): void => {
    const socket = socketRef.current;
    if (activeConversationRef.current === conversationId) activeConversationRef.current = null;
    if (joinedConversationRef.current === conversationId) joinedConversationRef.current = null;
    socket?.emit('conversation:leave', { conversationId }, (_ack: LeaveAck) => {
      if (socketRef.current === socket && joinedConversationRef.current === conversationId) {
        joinedConversationRef.current = null;
      }
    });
  }, []);

  const sendMessage = useCallback((
    conversationId: string,
    body: string,
    replyToId?: string,
    clientRequestId?: string,
  ): Promise<SendAck> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      // Sin conexión real no se encola: el REST lo guarda ya, sin esperar a que reconecte.
      if (!socket || !socket.connected) {
        resolve({ ok: false, error: 'disconnected' });
        return;
      }
      socket
        .timeout(SEND_ACK_TIMEOUT_MS)
        .emit(
          'message:send',
          { conversationId, body, ...(replyToId ? { replyToId } : {}), ...(clientRequestId ? { clientRequestId } : {}) },
          (error: Error | null, ack: SendAck) => {
            if (error) {
              resolve({ ok: false, error: 'timeout' });
              return;
            }
            const parsed = ack?.message ? messageSchema.safeParse(ack.message) : null;
            resolve({ ok: Boolean(ack?.ok), ...(ack?.error ? { error: ack.error } : {}), ...(parsed?.success ? { message: parsed.data } : {}) });
          },
        );
    });
  }, []);

  /** Avisa de que se está escribiendo; sin socket no hace nada (es un adorno, no un dato). */
  const sendTyping = useCallback((conversationId: string, typing: boolean): void => {
    if (joinedConversationRef.current !== conversationId) return;
    socketRef.current?.emit('typing', { conversationId, typing });
  }, []);

  return { connectionState, joinConversation, leaveConversation, sendMessage, sendTyping };
}

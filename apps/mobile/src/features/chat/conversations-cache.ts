import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { ConversationPage, ConversationSummary } from '@gymsheet/schemas';

/**
 * Caché de la lista de conversaciones (M01/M04).
 *
 * Hay dos formas bajo la misma raíz `['chat','conversations']`: el arreglo
 * completo (cabeceras, reenviar, ajustes) y la lista paginada de la bandeja.
 * Un hilo abierto cambia una fila a la vez: se parchea en la caché en vez de
 * invalidar y volver a pedir la lista entera por cada mensaje.
 */
export const CONVERSATIONS_KEY = ['chat', 'conversations'] as const;
export const CONVERSATIONS_PAGED_KEY = ['chat', 'conversations', 'paged'] as const;
export const CONVERSATIONS_PAGE_SIZE = 30;

/** La fila de UNA conversación (cabecera del hilo): se siembra desde la lista ya traída. */
export const conversationRowKey = (conversationId: string) => ['chat', 'conversations', 'row', conversationId] as const;

type PagedData = InfiniteData<ConversationPage, string | null>;

/** Cuánto vale una lista ya traída para la cabecera de un hilo: abrir otro chat no la vuelve a pedir. */
export const CONVERSATIONS_HEADER_STALE_MS = 5 * 60_000;

function mapRows(
  queryClient: QueryClient,
  update: (rows: ConversationSummary[]) => ConversationSummary[],
): void {
  queryClient.setQueryData<ConversationSummary[]>(CONVERSATIONS_KEY, (current) => (current ? update(current) : current));
  queryClient.setQueryData<PagedData>(CONVERSATIONS_PAGED_KEY, (current) =>
    current ? { ...current, pages: current.pages.map((page) => ({ ...page, items: update(page.items) })) } : current,
  );
  queryClient.setQueriesData<ConversationSummary>({ queryKey: ROW_ROOT }, (current) =>
    current ? update([current])[0] : current,
  );
}

const ROW_ROOT = ['chat', 'conversations', 'row'] as const;
const isRowQuery = (key: readonly unknown[]) => key[2] === 'row';

/** Cambia campos de una fila en las dos formas de la caché. */
export function patchConversation(
  queryClient: QueryClient,
  conversationId: string,
  patch: Partial<ConversationSummary>,
): void {
  mapRows(queryClient, (rows) =>
    rows.map((row) => (row.conversationId === conversationId ? { ...row, ...patch } : row)));
}

/** Quita la fila (chat cerrado o revocado). */
export function removeConversation(queryClient: QueryClient, conversationId: string): void {
  mapRows(queryClient, (rows) => rows.filter((row) => row.conversationId !== conversationId));
  // `setQueriesData` con undefined no cambia nada: la fila de cabecera se descarta.
  queryClient.removeQueries({ queryKey: conversationRowKey(conversationId), exact: true });
}

/** La fila de una conversación, de cualquiera de las formas de la caché. */
export function findCachedConversation(queryClient: QueryClient, conversationId: string): ConversationSummary | undefined {
  const full = queryClient.getQueryData<ConversationSummary[]>(CONVERSATIONS_KEY)
    ?.find((row) => row.conversationId === conversationId);
  if (full) return full;
  const row = queryClient.getQueryData<ConversationSummary>(conversationRowKey(conversationId));
  if (row) return row;
  return queryClient.getQueryData<PagedData>(CONVERSATIONS_PAGED_KEY)
    ?.pages.flatMap((page) => page.items)
    .find((row) => row.conversationId === conversationId);
}

/**
 * Marca la lista como vieja sin pedirla ahora: con un hilo abierto nadie la
 * está mirando. Se vuelve a traer una sola vez al salir (`refreshConversations`).
 */
export function markConversationsStale(queryClient: QueryClient): void {
  // La fila de cabecera se parcha en sitio: invalidarla reintroduciria la lista completa al reabrir.
  void queryClient.invalidateQueries({
    queryKey: CONVERSATIONS_KEY,
    refetchType: 'none',
    predicate: (query) => !isRowQuery(query.queryKey),
  });
}

/** Refresco real (al salir del hilo, o desde la bandeja). */
export function refreshConversations(queryClient: QueryClient): void {
  // Las filas de cabecera ya se parchan en sitio; invalidarlas haria que reabrir un hilo
  // volviera a pedir la lista completa.
  void queryClient.invalidateQueries({
    queryKey: CONVERSATIONS_KEY,
    predicate: (query) => !isRowQuery(query.queryKey),
  });
}

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QueryClient } from '@tanstack/query-core';
import {
  CONVERSATIONS_KEY,
  CONVERSATIONS_PAGED_KEY,
  conversationRowKey,
  findCachedConversation,
  markConversationsStale,
  patchConversation,
  refreshConversations,
  removeConversation,
} from './conversations-cache.ts';

const row = (id: string, extra: Record<string, unknown> = {}) => ({ conversationId: id, unreadCount: 0, ...extra }) as never;
const unread = (value: unknown) => (value as { unreadCount: number } | undefined)?.unreadCount;

function seeded() {
  const qc = new QueryClient();
  qc.setQueryData(CONVERSATIONS_KEY, [row('a'), row('b')]);
  qc.setQueryData(CONVERSATIONS_PAGED_KEY, { pageParams: [null], pages: [{ items: [row('a')], nextCursor: null }] });
  qc.setQueryData(conversationRowKey('a'), row('a'));
  return qc;
}

describe('conversations-cache', () => {
  it('parchea la fila en las tres formas de la cache', () => {
    const qc = seeded();
    patchConversation(qc, 'a', { unreadCount: 3 } as never);
    assert.equal(unread(findCachedConversation(qc, 'a')), 3);
    assert.equal(unread((qc.getQueryData(CONVERSATIONS_KEY) as unknown[])[0]), 3);
    assert.equal(unread(qc.getQueryData(conversationRowKey('a'))), 3);
    const paged = qc.getQueryData(CONVERSATIONS_PAGED_KEY) as { pages: { items: unknown[] }[] };
    assert.equal(unread(paged.pages[0]?.items[0]), 3);
    assert.equal(unread(findCachedConversation(qc, 'b')), 0);
  });

  it('quita la fila de todas partes, incluida la cabecera', () => {
    const qc = seeded();
    removeConversation(qc, 'a');
    assert.equal(findCachedConversation(qc, 'a'), undefined);
    assert.equal(qc.getQueryData(conversationRowKey('a')), undefined);
    assert.equal((qc.getQueryData(CONVERSATIONS_KEY) as unknown[]).length, 1);
  });

  it('encuentra la fila solo en la lista paginada', () => {
    const qc = new QueryClient();
    qc.setQueryData(CONVERSATIONS_PAGED_KEY, { pageParams: [null], pages: [{ items: [row('z')], nextCursor: 'x' }] });
    assert.ok(findCachedConversation(qc, 'z'));
  });

  it('marcar como vieja no invalida la fila de cabecera', () => {
    const qc = seeded();
    markConversationsStale(qc);
    assert.equal(qc.getQueryState(CONVERSATIONS_KEY)?.isInvalidated, true);
    assert.equal(qc.getQueryState(conversationRowKey('a'))?.isInvalidated, false);
  });

  it('refreshConversations no invalida la fila de cabecera', () => {
    const qc = seeded();
    refreshConversations(qc);
    assert.equal(qc.getQueryState(conversationRowKey('a'))?.isInvalidated, false);
    assert.equal(qc.getQueryState(CONVERSATIONS_KEY)?.isInvalidated, true);
  });
});


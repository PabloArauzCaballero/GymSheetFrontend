import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { chatService } from '@/api/services';
import { BackLink } from '@/components/nav';
import { Card, Divider, ScrollScreen, ScreenHeader } from '@/components/layout';
import { ChatConversationRow } from '@/components/chat-conversation-row';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback';
import { Button } from '@/components/ui';
import { TourTarget, useScreenTour } from '@/components/tour';
import { CONVERSATIONS_PAGED_KEY, CONVERSATIONS_PAGE_SIZE } from '@/features/chat/conversations-cache';

export default function ChatListScreen() {
  const router = useRouter();
  useScreenTour('chat');
  // Paginada con cursor (M01): la primera pantalla trae 30 filas, no toda la historia de chats.
  const conversations = useInfiniteQuery({
    queryKey: CONVERSATIONS_PAGED_KEY,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      chatService.listConversationsPage({ limit: CONVERSATIONS_PAGE_SIZE, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor,
  });
  const rows = conversations.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ScrollScreen
      onRefresh={() => void conversations.refetch()}
      refreshing={conversations.isFetching && !conversations.isFetchingNextPage}
    >
      <BackLink />
      <ScreenHeader
        subtitle="Habla con las conexiones que ya aceptaste."
        title="Chat"
        tourKey="chat"
      />

      <TourTarget id="chat.list">
      {conversations.isPending ? (
        <Skeleton height={200} />
      ) : conversations.isError ? (
        <ErrorState error={conversations.error} onRetry={() => void conversations.refetch()} />
      ) : rows.length ? (
        <>
          <Card>
            {rows.map((conversation, index) => (
              <View key={conversation.conversationId}>
                {index > 0 ? <Divider /> : null}
                <ChatConversationRow
                  conversation={conversation}
                  onPress={() =>
                    router.push({ pathname: '/chat/[id]', params: { id: conversation.conversationId } })
                  }
                />
              </View>
            ))}
          </Card>
          {conversations.hasNextPage ? (
            <Button
              label="Ver más conversaciones"
              loading={conversations.isFetchingNextPage}
              onPress={() => void conversations.fetchNextPage()}
              variant="secondary"
            />
          ) : null}
        </>
      ) : (
        <EmptyState
          icon="chatbubbles-outline"
          mascot="wink"
          message="Conecta con un socio y envíale un mensaje desde Comunidad."
          title="Sin conversaciones"
        />
      )}
      </TourTarget>
    </ScrollScreen>
  );
}

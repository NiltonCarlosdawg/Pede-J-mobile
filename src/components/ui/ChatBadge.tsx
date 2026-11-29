import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { useAppSelector } from '../../store';
import { selectHasUnreadChat } from '../../store/chatSlice';
import { useTheme } from '../../hooks/useTheme';
import { useGetUnreadMessagesQuery } from '../../hooks/useApi';
import { CHAT_POLL_CONNECTED_MS, useChatRealtime } from '../../hooks/useChatRealtime';

interface ChatBadgeProps {
  orderId?: string;
  size?: number;
}

export function ChatBadge({ orderId, size = 24 }: ChatBadgeProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const localUnread = useAppSelector((state) =>
    orderId ? selectHasUnreadChat(state, orderId) : false,
  );
  // Cada mensagem recebida por WebSocket refaz a contagem; sem ligação volta ao
  // polling de 15s. Em caso de falha da API, o RTK mantém o último valor lido.
  const refetchRef = useRef<() => void>(() => undefined);
  const { connected } = useChatRealtime(orderId, () => refetchRef.current());
  const { data: unreadData, refetch } = useGetUnreadMessagesQuery(orderId ?? '', {
    pollingInterval: connected ? CHAT_POLL_CONNECTED_MS : 15000,
    skip: !orderId,
  });
  refetchRef.current = () => {
    if (orderId) void refetch();
  };
  const remoteUnread = Number(unreadData?.unreadCount ?? 0);

  const hasUnread = remoteUnread > 0 || localUnread;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          position: 'relative',
          padding: 4,
        },
        badge: {
          position: 'absolute',
          top: -2,
          right: -2,
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: colors.error,
          borderWidth: 2,
          borderColor: colors.background,
        },
      }),
    [colors],
  );

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() =>
        router.push({
          pathname: '/chat',
          params: orderId ? { orderId } : undefined,
        })
      }
      activeOpacity={0.7}
    >
      <MaterialCommunityIcons name="chat-outline" size={size} color={colors.onSurface} />
      {hasUnread && <View style={styles.badge} />}
    </TouchableOpacity>
  );
}

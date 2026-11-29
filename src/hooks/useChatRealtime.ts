import { useEffect, useRef, useState } from 'react';
import { subscribeOrderChat } from '../services/realtime';

/** Polling quando a ligação em tempo real falha, e de segurança quando liga. */
export const CHAT_POLL_FALLBACK_MS = 5000;
export const CHAT_POLL_CONNECTED_MS = 60000;

/**
 * Liga o chat de um pedido ao WebSocket: cada `chat:message` chama `onMessage`
 * (tipicamente o `refetch` do RTK Query). Devolve o intervalo de polling a usar:
 * curto enquanto não houver ligação, longo (só de segurança) quando houver.
 */
export function useChatRealtime(orderId: string | undefined, onMessage: () => void) {
  const [connected, setConnected] = useState(false);
  const callback = useRef(onMessage);
  callback.current = onMessage;

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    subscribeOrderChat(orderId, () => callback.current())
      .then((off) => {
        if (cancelled) off();
        else {
          unsubscribe = off;
          setConnected(true);
        }
      })
      .catch(() => {
        if (!cancelled) setConnected(false);
      });
    return () => {
      cancelled = true;
      unsubscribe?.();
      setConnected(false);
    };
  }, [orderId]);

  return {
    connected,
    pollingInterval: connected ? CHAT_POLL_CONNECTED_MS : CHAT_POLL_FALLBACK_MS,
  };
}

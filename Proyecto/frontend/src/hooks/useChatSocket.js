import { useCallback, useEffect, useRef, useState } from 'react';
import { config } from '../config';
import { api, mock } from '../api';
import { tokenStore } from '../api/http';

function getWsUrl() {
  if (!config.wsUrl) return null;
  try {
    return new URL(config.wsUrl);
  } catch {
    return null;
  }
}

const initialStatus = config.useMock ? 'online' : getWsUrl() ? 'connecting' : 'disabled';

/**
 * Conexión WebSocket del chat.
 * - Se conecta a VITE_WS_URL?token=<jwt> y se reconecta con backoff si se cae.
 * - Mensaje entrante esperado: { "type": "message", "message": { id, from, to, content, createdAt } }
 * - Envío: { "type": "message", "to": "<friendId>", "content": "..." }
 *   Si el socket no está abierto, se envía por HTTP (POST /chat/:friendId/messages).
 */
export function useChatSocket(onMessage) {
  const handlerRef = useRef(onMessage);
  const wsRef = useRef(null);
  const [status, setStatus] = useState(initialStatus);

  // Siempre usar la versión más reciente del callback sin reconectar el socket
  useEffect(() => {
    handlerRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (config.useMock) return mock.subscribeChat((m) => handlerRef.current(m));
    const baseUrl = getWsUrl();
    if (!baseUrl) return undefined;

    let closed = false;
    let retry = 0;
    let timer;

    function connect() {
      const url = new URL(baseUrl);
      const token = tokenStore.get();
      if (token) url.searchParams.set('token', token);

      const ws = new WebSocket(url.toString());
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setStatus('online');
      };
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.type === 'message' && data.message) handlerRef.current(data.message);
        } catch { /* mensaje no JSON, se ignora */ }
      };
      ws.onerror = () => ws.close();
      ws.onclose = () => {
        wsRef.current = null;
        if (closed) return;
        setStatus('offline');
        timer = setTimeout(connect, Math.min(1000 * 2 ** retry++, 15000));
      };
    }

    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      wsRef.current?.close();
    };
  }, []);

  const send = useCallback(async (to, content) => {
    if (config.useMock) return mock.sendMessage(to, content);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'message', to, content }));
      return null; // el servidor devuelve el mensaje guardado por el mismo socket
    }
    const saved = await api.sendMessage(to, content);
    handlerRef.current(saved);
    return saved;
  }, []);

  return { send, status };
}

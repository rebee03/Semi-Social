import type { Server as HttpServer, IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { getTokenVerifier } from '../auth/token-verifier';
import { query } from '../database/pool';
import { sendDirectMessage, type ChatMessage } from '../modules/chat/chat.service';
import { ChatNotificationSubscriber } from './chat.notifications';

interface AuthenticatedSocket extends WebSocket {
  userId: string;
}

const incomingMessageSchema = z.object({
  type: z.literal('message'),
  to: z.string().uuid(),
  content: z.string().trim().min(1).max(2_000)
});

function rejectUpgrade(socket: Duplex, status = '401 Unauthorized'): void {
  socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

export async function registerChatGateway(httpServer: HttpServer): Promise<{
  close(): Promise<void>;
}> {
  const verifier = getTokenVerifier();
  const webSocketServer = new WebSocketServer({ noServer: true });
  const connections = new Map<string, Set<AuthenticatedSocket>>();

  const deliver = (message: ChatMessage) => {
    const payload = JSON.stringify({ type: 'message', message });
    for (const userId of new Set([message.from, message.to])) {
      for (const client of connections.get(userId) ?? []) {
        if (client.readyState === WebSocket.OPEN) client.send(payload);
      }
    }
  };
  const notifications = new ChatNotificationSubscriber(deliver);
  await notifications.start();

  const onUpgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    void (async () => {
      try {
        const url = new URL(request.url ?? '', `http://${request.headers.host ?? 'localhost'}`);
        if (url.pathname !== '/ws') {
          rejectUpgrade(socket, '404 Not Found');
          return;
        }

        const token = url.searchParams.get('token');
        if (!token) {
          rejectUpgrade(socket);
          return;
        }

        const tokenUser = await verifier.verify(token);
        const user = await query<{ id: string }>(
          `SELECT id FROM users WHERE id::text = $1 OR cognito_sub = $1 LIMIT 1`,
          [tokenUser.id]
        );
        if (user.rowCount === 0) {
          rejectUpgrade(socket);
          return;
        }

        webSocketServer.handleUpgrade(request, socket, head, (client) => {
          const authenticated = client as AuthenticatedSocket;
          authenticated.userId = user.rows[0].id;
          webSocketServer.emit('connection', authenticated, request);
        });
      } catch {
        rejectUpgrade(socket);
      }
    })();
  };
  httpServer.on('upgrade', onUpgrade);

  webSocketServer.on('connection', (socket: AuthenticatedSocket) => {
    const userConnections = connections.get(socket.userId) ?? new Set<AuthenticatedSocket>();
    userConnections.add(socket);
    connections.set(socket.userId, userConnections);

    socket.on('message', (raw) => {
      void (async () => {
        try {
          const input = incomingMessageSchema.parse(JSON.parse(raw.toString()));
          await sendDirectMessage(socket.userId, input.to, input.content);
        } catch (error) {
          socket.send(JSON.stringify({
            type: 'error',
            message: error instanceof Error ? error.message : 'No se pudo enviar el mensaje'
          }));
        }
      })();
    });

    socket.on('close', () => {
      const active = connections.get(socket.userId);
      active?.delete(socket);
      if (active?.size === 0) connections.delete(socket.userId);
    });
  });

  return {
    async close() {
      httpServer.off('upgrade', onUpgrade);
      for (const clients of connections.values()) {
        for (const client of clients) client.close(1001, 'Servidor cerrando');
      }
      await notifications.stop();
      await new Promise<void>((resolve) => webSocketServer.close(() => resolve()));
    }
  };
}

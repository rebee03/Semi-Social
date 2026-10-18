import type { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { query } from '../database/pool';
import { env } from '../config/env';
import { createMessage, assertConversationParticipant, listMessages, mapMessage } from '../modules/chat/chat.service';
import { AppError } from '../utils/http';
import { verifyAccessToken } from '../utils/jwt';

interface ChatSocketData {
  userId: string;
}

type ChatSocket = Socket<Record<string, never>, Record<string, never>, Record<string, never>, ChatSocketData>;

const sendSchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1).max(2_000)
});

const conversationSchema = z.object({ conversationId: z.string().uuid() });

function tokenFromSocket(socket: ChatSocket): string {
  const authToken = socket.handshake.auth?.token;
  const header = socket.handshake.headers.authorization;
  const token = typeof authToken === 'string' ? authToken : header?.replace(/^Bearer\s+/i, '');

  if (!token) {
    throw new AppError(401, 'Socket requiere token', 'AUTH_REQUIRED');
  }

  return token;
}

function acknowledge(ack: ((value: unknown) => void) | undefined, value: unknown): void {
  ack?.(value);
}

export function registerChatGateway(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN }
  });

  io.use(async (socket, next) => {
    try {
      const typedSocket = socket as ChatSocket;
      const user = verifyAccessToken(tokenFromSocket(typedSocket));
      const exists = await query('SELECT 1 FROM users WHERE id = $1', [user.id]);

      if (exists.rowCount === 0) {
        throw new AppError(401, 'Usuario no encontrado', 'USER_NOT_FOUND');
      }

      typedSocket.data.userId = user.id;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error('No autorizado'));
    }
  });

  io.on('connection', (socket) => {
    const chatSocket = socket as ChatSocket;
    const userRoom = `user:${chatSocket.data.userId}`;
    chatSocket.join(userRoom);

    chatSocket.on('chat:join', async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        const { conversationId } = conversationSchema.parse(payload);
        await assertConversationParticipant(conversationId, chatSocket.data.userId);
        await chatSocket.join(`conversation:${conversationId}`);
        acknowledge(ack, { ok: true, conversationId });
      } catch (error) {
        acknowledge(ack, { ok: false, error: error instanceof Error ? error.message : 'No autorizado' });
      }
    });

    chatSocket.on('chat:history', async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        const { conversationId } = conversationSchema.parse(payload);
        const messages = await listMessages(conversationId, chatSocket.data.userId);
        acknowledge(ack, { ok: true, messages: messages.map(mapMessage) });
      } catch (error) {
        acknowledge(ack, { ok: false, error: error instanceof Error ? error.message : 'No autorizado' });
      }
    });

    chatSocket.on('chat:send', async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        const input = sendSchema.parse(payload);
        const message = await createMessage(
          input.conversationId,
          chatSocket.data.userId,
          input.body
        );
        const mappedMessage = mapMessage(message);
        io.to(`conversation:${input.conversationId}`).emit('chat:message', mappedMessage);
        acknowledge(ack, { ok: true, message: mappedMessage });
      } catch (error) {
        acknowledge(ack, { ok: false, error: error instanceof Error ? error.message : 'No se pudo enviar' });
      }
    });

    chatSocket.on('chat:read', async (payload: unknown, ack?: (value: unknown) => void) => {
      try {
        const { conversationId } = conversationSchema.parse(payload);
        await assertConversationParticipant(conversationId, chatSocket.data.userId);
        await query(
          `UPDATE messages SET read_at = NOW()
           WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL`,
          [conversationId, chatSocket.data.userId]
        );
        io.to(`conversation:${conversationId}`).emit('chat:read', {
          conversationId,
          userId: chatSocket.data.userId
        });
        acknowledge(ack, { ok: true });
      } catch (error) {
        acknowledge(ack, { ok: false, error: error instanceof Error ? error.message : 'No autorizado' });
      }
    });
  });

  return io;
}

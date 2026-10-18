import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { io as connect, type Socket } from 'socket.io-client';
import { app } from '../src/app';
import { closePool, query } from '../src/database/pool';
import { registerChatGateway } from '../src/realtime/chat.gateway';

function assertStatus(actual: number, expected: number, action: string): void {
  if (actual !== expected) {
    throw new Error(`${action}: se esperaba ${expected} y se recibio ${actual}`);
  }
}

function waitForConnect(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve());
    socket.once('connect_error', reject);
  });
}

function waitForMessage(socket: Socket): Promise<{ body: string }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tiempo agotado esperando chat:message')), 5_000);
    socket.once('chat:message', (message: { body: string }) => {
      clearTimeout(timer);
      resolve(message);
    });
  });
}

function emitWithAck<T>(socket: Socket, event: string, payload: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    socket.timeout(5_000).emit(event, payload, (error: Error | null, result: T) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(result);
    });
  });
}

async function socketSmoke(): Promise<void> {
  const suffix = randomUUID().slice(0, 8);
  const password = 'SocketSmokePassword!';
  const firstEmail = `socket-a-${suffix}@example.com`;
  const secondEmail = `socket-b-${suffix}@example.com`;
  const userIds: string[] = [];
  const httpServer = createServer(app);
  const ioServer = registerChatGateway(httpServer);
  let firstSocket: Socket | undefined;
  let secondSocket: Socket | undefined;

  try {
    const listening = new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    await listening;
    const address = httpServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('No se pudo obtener el puerto de Socket.IO');
    }

    const register = async (username: string, email: string, dpi: string) => {
      const result = await request(app).post('/api/auth/register').send({
        username,
        fullName: username,
        email,
        dpi,
        password,
        repeatPassword: password
      });
      assertStatus(result.status, 201, `registro ${username}`);
      userIds.push(result.body.user.id);
      const verification = await request(app).post('/api/auth/verify-email').send({
        email,
        code: result.body.verificationCode
      });
      assertStatus(verification.status, 200, `verificacion ${username}`);
      const login = await request(app).post('/api/auth/login').send({ identifier: email, password });
      assertStatus(login.status, 200, `login ${username}`);
      return login.body.accessToken as string;
    };

    const firstToken = await register(`socket-a-${suffix}`, firstEmail, `dpi-a-${suffix}`);
    const secondToken = await register(`socket-b-${suffix}`, secondEmail, `dpi-b-${suffix}`);

    const friendship = await request(app)
      .post(`/api/friendships/${userIds[1]}`)
      .set('Authorization', `Bearer ${firstToken}`);
    assertStatus(friendship.status, 201, 'solicitud socket');
    const accepted = await request(app)
      .post(`/api/friendships/requests/${friendship.body.request.id}/accept`)
      .set('Authorization', `Bearer ${secondToken}`);
    assertStatus(accepted.status, 200, 'aceptar socket');

    const conversation = await request(app)
      .post(`/api/chat/conversations/${userIds[1]}`)
      .set('Authorization', `Bearer ${firstToken}`);
    assertStatus(conversation.status, 201, 'conversacion socket');
    const conversationId = conversation.body.conversation.id as string;

    firstSocket = connect(`http://127.0.0.1:${address.port}`, { auth: { token: firstToken } });
    secondSocket = connect(`http://127.0.0.1:${address.port}`, { auth: { token: secondToken } });
    await Promise.all([waitForConnect(firstSocket), waitForConnect(secondSocket)]);

    const firstJoin = await emitWithAck<{ ok: boolean }>(firstSocket, 'chat:join', { conversationId });
    const secondJoin = await emitWithAck<{ ok: boolean }>(secondSocket, 'chat:join', { conversationId });
    if (!firstJoin.ok || !secondJoin.ok) {
      throw new Error('No se pudieron unir ambos clientes a la conversacion');
    }

    const received = waitForMessage(secondSocket);
    const sent = await emitWithAck<{ ok: boolean; message: { body: string } }>(
      firstSocket,
      'chat:send',
      { conversationId, body: 'Mensaje Socket.IO' }
    );
    const message = await received;

    if (!sent.ok || message.body !== 'Mensaje Socket.IO') {
      throw new Error('El mensaje no llego al segundo cliente');
    }

    console.log(JSON.stringify({ status: 'ok', flow: 'socket-authenticated-message-delivery' }));
  } finally {
    firstSocket?.close();
    secondSocket?.close();
    await new Promise<void>((resolve) => ioServer.close(() => resolve()));
    if (userIds.length > 0) {
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
    }
    await closePool();
  }
}

socketSmoke().catch((error: unknown) => {
  console.error('Socket smoke test fallido:', error);
  process.exitCode = 1;
});

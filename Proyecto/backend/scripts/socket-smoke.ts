import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import WebSocket from 'ws';
import { app } from '../src/app';
import { closePool, query } from '../src/database/pool';
import { registerChatGateway } from '../src/realtime/chat.gateway';

function codeFrom(message: string): string {
  const code = message.match(/\d{6}/)?.[0];
  if (!code) throw new Error('Codigo local ausente');
  return code;
}

function opened(socket: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });
}

function nextMessage(socket: WebSocket): Promise<{ type: string; message: { content: string } }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tiempo agotado esperando WebSocket')), 5_000);
    socket.once('message', (data) => {
      clearTimeout(timer);
      resolve(JSON.parse(data.toString()));
    });
  });
}

async function createUser(username: string, password: string) {
  const registration = await request(app).post('/auth/register').send({
    username,
    fullName: username,
    email: `${username}@example.com`,
    dpi: `dpi-${username}`,
    password,
    profilePhotoKey: `Fotos_Perfil/${username}.jpg`,
    profilePhotoUrl: `https://example.com/${username}.jpg`
  });
  await request(app).post('/auth/confirm').send({ username, code: codeFrom(registration.body.message) });
  const login = await request(app).post('/auth/login').send({ username, password });
  return login.body as { token: string; user: { id: string } };
}

async function socketSmoke(): Promise<void> {
  const suffix = randomUUID().slice(0, 8);
  const password = 'SocketSmokePassword!';
  const userIds: string[] = [];
  const httpServer = createServer(app);
  const gateway = await registerChatGateway(httpServer);
  let firstSocket: WebSocket | undefined;
  let secondSocket: WebSocket | undefined;

  try {
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const address = httpServer.address();
    if (!address || typeof address === 'string') throw new Error('Puerto WebSocket no disponible');

    const first = await createUser(`ws-a-${suffix}`, password);
    const second = await createUser(`ws-b-${suffix}`, password);
    userIds.push(first.user.id, second.user.id);

    const pending = await request(app)
      .post('/friends/requests')
      .set('Authorization', `Bearer ${first.token}`)
      .send({ toUserId: second.user.id });
    await request(app)
      .put(`/friends/requests/${pending.body.id}`)
      .set('Authorization', `Bearer ${second.token}`)
      .send({ action: 'accept' });

    firstSocket = new WebSocket(`ws://127.0.0.1:${address.port}/ws?token=${encodeURIComponent(first.token)}`);
    secondSocket = new WebSocket(`ws://127.0.0.1:${address.port}/ws?token=${encodeURIComponent(second.token)}`);
    await Promise.all([opened(firstSocket), opened(secondSocket)]);

    const senderConfirmation = nextMessage(firstSocket);
    const recipientDelivery = nextMessage(secondSocket);
    firstSocket.send(JSON.stringify({ type: 'message', to: second.user.id, content: 'Mensaje WebSocket' }));
    const [senderEvent, recipientEvent] = await Promise.all([senderConfirmation, recipientDelivery]);

    if (senderEvent.message.content !== 'Mensaje WebSocket'
      || recipientEvent.message.content !== 'Mensaje WebSocket') {
      throw new Error('No se entrego el mensaje a ambos clientes');
    }

    console.log(JSON.stringify({ status: 'ok', flow: 'native-websocket-rds-notify' }));
  } finally {
    firstSocket?.close();
    secondSocket?.close();
    await gateway.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    if (userIds.length > 0) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
    await closePool();
  }
}

socketSmoke().catch((error: unknown) => {
  console.error('Socket smoke test fallido:', error);
  process.exitCode = 1;
});

import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { app } from '../src/app';
import { closePool, query } from '../src/database/pool';

function assertStatus(actual: number, expected: number, action: string): void {
  if (actual !== expected) {
    throw new Error(`${action}: se esperaba ${expected} y se recibio ${actual}`);
  }
}

async function httpSmoke(): Promise<void> {
  const suffix = randomUUID().slice(0, 8);
  const password = 'LocalSmokePassword!';
  const firstEmail = `smoke-a-${suffix}@example.com`;
  const secondEmail = `smoke-b-${suffix}@example.com`;
  const createdUserIds: string[] = [];

  try {
    const firstRegistration = await request(app).post('/api/auth/register').send({
      username: `smoke-a-${suffix}`,
      fullName: 'Smoke A',
      email: firstEmail,
      dpi: `dpi-a-${suffix}`,
      password,
      repeatPassword: password
    });
    assertStatus(firstRegistration.status, 201, 'registro A');
    createdUserIds.push(firstRegistration.body.user.id);

    const secondRegistration = await request(app).post('/api/auth/register').send({
      username: `smoke-b-${suffix}`,
      fullName: 'Smoke B',
      email: secondEmail,
      dpi: `dpi-b-${suffix}`,
      password,
      repeatPassword: password
    });
    assertStatus(secondRegistration.status, 201, 'registro B');
    createdUserIds.push(secondRegistration.body.user.id);

    const firstVerification = await request(app).post('/api/auth/verify-email').send({
      email: firstEmail,
      code: firstRegistration.body.verificationCode
    });
    assertStatus(firstVerification.status, 200, 'verificacion A');

    const secondVerification = await request(app).post('/api/auth/verify-email').send({
      email: secondEmail,
      code: secondRegistration.body.verificationCode
    });
    assertStatus(secondVerification.status, 200, 'verificacion B');

    const firstLogin = await request(app).post('/api/auth/login').send({
      identifier: firstEmail,
      password
    });
    assertStatus(firstLogin.status, 200, 'login A');
    const firstToken = firstLogin.body.accessToken;

    const secondLogin = await request(app).post('/api/auth/login').send({
      identifier: secondEmail,
      password
    });
    assertStatus(secondLogin.status, 200, 'login B');
    const secondToken = secondLogin.body.accessToken;

    const friendshipRequest = await request(app)
      .post(`/api/friendships/${createdUserIds[1]}`)
      .set('Authorization', `Bearer ${firstToken}`);
    assertStatus(friendshipRequest.status, 201, 'solicitud de amistad');

    const accepted = await request(app)
      .post(`/api/friendships/requests/${friendshipRequest.body.request.id}/accept`)
      .set('Authorization', `Bearer ${secondToken}`);
    assertStatus(accepted.status, 200, 'aceptar amistad');

    const post = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${firstToken}`)
      .send({
        imageKey: `post/${suffix}/sample.jpg`,
        description: 'Publicacion de prueba local',
        tags: ['campus', 'prueba']
      });
    assertStatus(post.status, 201, 'crear publicacion');

    const feed = await request(app)
      .get('/api/posts')
      .set('Authorization', `Bearer ${secondToken}`);
    assertStatus(feed.status, 200, 'consultar feed');

    const comment = await request(app)
      .post(`/api/posts/${post.body.post.id}/comments`)
      .set('Authorization', `Bearer ${secondToken}`)
      .send({ body: 'Comentario de prueba' });
    assertStatus(comment.status, 201, 'crear comentario');

    const conversation = await request(app)
      .post(`/api/chat/conversations/${createdUserIds[1]}`)
      .set('Authorization', `Bearer ${firstToken}`);
    assertStatus(conversation.status, 201, 'crear conversacion');

    const message = await request(app)
      .post(`/api/chat/conversations/${conversation.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${firstToken}`)
      .send({ body: 'Mensaje de prueba en tiempo real' });
    assertStatus(message.status, 201, 'crear mensaje');

    const history = await request(app)
      .get(`/api/chat/conversations/${conversation.body.conversation.id}/messages`)
      .set('Authorization', `Bearer ${secondToken}`);
    assertStatus(history.status, 200, 'consultar historial');

    const translation = await request(app)
      .post('/api/integrations/translate')
      .set('Authorization', `Bearer ${firstToken}`)
      .send({ text: 'hola', targetLanguage: 'en' });
    assertStatus(translation.status, 200, 'traducir texto');

    console.log(JSON.stringify({ status: 'ok', flows: [
      'auth',
      'friendships',
      'posts',
      'comments',
      'chat',
      'translation'
    ] }));
  } finally {
    if (createdUserIds.length > 0) {
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
    }
    await closePool();
  }
}

httpSmoke().catch((error: unknown) => {
  console.error('HTTP smoke test fallido:', error);
  process.exitCode = 1;
});

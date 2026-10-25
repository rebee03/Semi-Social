import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { app } from '../src/app';
import { closePool, query } from '../src/database/pool';

function expectStatus(actual: number, expected: number, action: string): void {
  if (actual !== expected) throw new Error(`${action}: esperado ${expected}, recibido ${actual}`);
}

function localCode(message: string): string {
  const code = message.match(/\d{6}/)?.[0];
  if (!code) throw new Error('La autenticacion local no devolvio codigo de desarrollo');
  return code;
}

async function registerAndLogin(username: string, email: string, dpi: string, password: string) {
  const registration = await request(app).post('/auth/register').send({
    username,
    fullName: username,
    email,
    dpi,
    password,
    profilePhotoKey: `Fotos_Perfil/${username}.jpg`,
    profilePhotoUrl: `https://example.com/${username}.jpg`
  });
  expectStatus(registration.status, 201, 'registro');
  const confirmation = await request(app).post('/auth/confirm').send({
    username,
    code: localCode(registration.body.message)
  });
  expectStatus(confirmation.status, 200, 'confirmacion');
  const login = await request(app).post('/auth/login').send({ username, password });
  expectStatus(login.status, 200, 'login');
  return login.body as { token: string; user: { id: string } };
}

async function httpSmoke(): Promise<void> {
  const suffix = randomUUID().slice(0, 8);
  const password = 'LocalSmokePassword!';
  const createdUserIds: string[] = [];

  try {
    const first = await registerAndLogin(
      `smoke-a-${suffix}`,
      `smoke-a-${suffix}@example.com`,
      `dpi-a-${suffix}`,
      password
    );
    const second = await registerAndLogin(
      `smoke-b-${suffix}`,
      `smoke-b-${suffix}@example.com`,
      `dpi-b-${suffix}`,
      password
    );
    createdUserIds.push(first.user.id, second.user.id);

    const users = await request(app)
      .get('/users?scope=non-friends')
      .set('Authorization', `Bearer ${first.token}`);
    expectStatus(users.status, 200, 'usuarios');
    if ('email' in users.body[0] || 'dpi' in users.body[0]) {
      throw new Error('El listado publico expuso datos privados');
    }

    const friendship = await request(app)
      .post('/friends/requests')
      .set('Authorization', `Bearer ${first.token}`)
      .send({ toUserId: second.user.id });
    expectStatus(friendship.status, 201, 'solicitud');
    const accepted = await request(app)
      .put(`/friends/requests/${friendship.body.id}`)
      .set('Authorization', `Bearer ${second.token}`)
      .send({ action: 'accept' });
    expectStatus(accepted.status, 200, 'aceptacion');

    const postId = randomUUID();
    await query(
      `INSERT INTO posts (id, author_id, image_key, image_url, description)
       VALUES ($1, $2, $3, $4, $5)`,
      [postId, first.user.id, `Fotos_Publicadas/${suffix}.jpg`, `https://example.com/${suffix}.jpg`, 'Prueba']
    );
    const feed = await request(app)
      .get('/posts')
      .set('Authorization', `Bearer ${second.token}`);
    expectStatus(feed.status, 200, 'feed');
    if (!Array.isArray(feed.body) || feed.body[0]?.id !== postId) throw new Error('Feed incompatible');

    const comment = await request(app)
      .post(`/posts/${postId}/comments`)
      .set('Authorization', `Bearer ${second.token}`)
      .send({ content: 'Comentario de contrato' });
    expectStatus(comment.status, 201, 'comentario');
    if (comment.body.content !== 'Comentario de contrato') throw new Error('Comentario incompatible');

    const message = await request(app)
      .post(`/chat/${second.user.id}/messages`)
      .set('Authorization', `Bearer ${first.token}`)
      .send({ content: 'Mensaje REST' });
    expectStatus(message.status, 201, 'mensaje');
    const history = await request(app)
      .get(`/chat/${first.user.id}/messages`)
      .set('Authorization', `Bearer ${second.token}`);
    expectStatus(history.status, 200, 'historial');
    if (!Array.isArray(history.body) || history.body[0]?.content !== 'Mensaje REST') {
      throw new Error('Historial incompatible');
    }

    const pendingTranslate = await request(app)
      .post('/translate')
      .set('Authorization', `Bearer ${first.token}`)
      .send({ text: 'hola', sourceLanguage: 'auto', targetLanguage: 'en' });
    expectStatus(pendingTranslate.status, 501, 'integracion pendiente');

    console.log(JSON.stringify({ status: 'ok', contract: ['users', 'friends', 'posts', 'comments', 'chat'] }));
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

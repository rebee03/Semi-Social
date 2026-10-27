import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

describe('HTTP contract', () => {
  it('returns a JSON 404 for an unknown route', async () => {
    const response = await request(app).get('/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Ruta no encontrada' });
  });

  it('rejects invalid registration data before accessing the database', async () => {
    const response = await request(app)
      .post('/auth/register')
      .send({ email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Los datos enviados no son validos' });
  });

  it('allows opening the chatbot before login', async () => {
    const response = await request(app).post('/bot/message').send({
      text: 'Hola',
      sessionId: 'test-session'
    });

    expect(response.status).toBe(501);
    expect(response.body.message).toContain('Amazon Lex');
  });

  it('returns 413 when the facial image request exceeds the configured limit', async () => {
    const response = await request(app)
      .post('/auth/face-login')
      .send({ username: 'demo', image: 'x'.repeat(7 * 1024 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.message).toContain('5 MB');
  });
});

import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { query } from './database/pool';
import { env } from './config/env';
import { errorHandler } from './middleware/error-handler';
import { authRouter } from './modules/auth/auth.routes';
import { chatRouter } from './modules/chat/chat.routes';
import { friendshipsRouter } from './modules/friendships/friendships.routes';
import { integrationsRouter } from './modules/integrations/integrations.routes';
import { mediaRouter } from './modules/integrations/media.routes';
import { postsRouter } from './modules/posts/posts.routes';
import { usersRouter } from './modules/users/users.routes';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN,
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use('/media', express.static(path.join(__dirname, '../uploads')));

app.get('/health', async (_request, response) => {
  try {
    const result = await query<{ now: string; database: string }>(
      'SELECT NOW()::text AS now, current_database() AS database'
    );
    response.json({
      status: 'ok',
      service: 'semi-social-backend',
      database: result.rows[0].database,
      checkedAt: result.rows[0].now
    });
  } catch {
    response.status(503).json({
      status: 'degraded',
      service: 'semi-social-backend',
      database: 'unavailable'
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/friendships', friendshipsRouter);
app.use('/api/posts', postsRouter);
app.use('/api/chat', chatRouter);
app.use('/api/integrations', integrationsRouter);
app.use('/api/media', mediaRouter);

app.use((_request, response) => {
  response.status(404).json({
    error: { code: 'ROUTE_NOT_FOUND', message: 'Ruta no encontrada' }
  });
});

app.use(errorHandler);

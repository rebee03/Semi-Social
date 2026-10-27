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
import { postsRouter } from './modules/posts/posts.routes';
import { usersRouter } from './modules/users/users.routes';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: env.CORS_ORIGIN === '*'
    ? true
    : env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
  methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use('/auth/face-login', express.json({ limit: '7mb' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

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

if (env.AUTH_TOKEN_PROVIDER === 'cognito' || env.ENABLE_LOCAL_AUTH) {
  app.use('/auth', authRouter);
}
app.use('/users', usersRouter);
app.use('/friends', friendshipsRouter);
app.use('/posts', postsRouter);
app.use('/chat', chatRouter);
app.use('/', integrationsRouter);

app.use((_request, response) => {
  response.status(404).json({
    message: 'Ruta no encontrada'
  });
});

app.use(errorHandler);

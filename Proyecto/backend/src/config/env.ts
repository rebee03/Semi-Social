import 'dotenv/config';
import { z } from 'zod';

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((value) => value === true || (typeof value === 'string' && value.toLowerCase() === 'true'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  JWT_EXPIRES_IN: z.string().default('2h'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string().min(1),
  DB_SCHEMA: z.string().regex(/^[a-z_][a-z0-9_]*$/).default('semi_social_i2'),
  DB_SSL: booleanFromEnv.default(true),
  DB_SSL_REJECT_UNAUTHORIZED: booleanFromEnv.default(false),
  DB_POOL_MAX: z.coerce.number().int().positive().max(20).default(5)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Configuracion invalida:', parsed.error.flatten().fieldErrors);
  throw new Error('No se puede iniciar por variables de entorno invalidas');
}

export const env = parsed.data;

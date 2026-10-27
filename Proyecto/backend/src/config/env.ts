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
  ENABLE_LOCAL_AUTH: booleanFromEnv.default(true),
  AUTH_TOKEN_PROVIDER: z.enum(['local-jwt', 'cognito']).default('local-jwt'),
  IDENTITY_PROFILE_PROVIDER: z.enum(['local-rds', 'cognito']).default('local-rds'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  JWT_EXPIRES_IN: z.string().default('2h'),
  AWS_REGION: z.string().default('us-east-1'),
  COGNITO_USER_POOL_ID: z.string().optional(),
  COGNITO_CLIENT_ID: z.string().optional(),
  REKOGNITION_REGION: z.string().default('us-east-2'),
  PROFILE_IMAGE_BUCKET: z.string().optional(),
  FACE_MATCH_THRESHOLD: z.coerce.number().min(0).max(100).default(90),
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

if (
  (env.AUTH_TOKEN_PROVIDER === 'cognito' || env.IDENTITY_PROFILE_PROVIDER === 'cognito')
  && (!env.COGNITO_USER_POOL_ID || !env.COGNITO_CLIENT_ID)
) {
  throw new Error(
    'COGNITO_USER_POOL_ID y COGNITO_CLIENT_ID son obligatorios cuando Cognito esta activo'
  );
}

if (env.NODE_ENV === 'production' && env.AUTH_TOKEN_PROVIDER === 'local-jwt') {
  throw new Error('AUTH_TOKEN_PROVIDER=local-jwt no esta permitido en produccion');
}

if (env.NODE_ENV === 'production' && env.IDENTITY_PROFILE_PROVIDER === 'local-rds') {
  throw new Error('IDENTITY_PROFILE_PROVIDER=local-rds no esta permitido en produccion');
}

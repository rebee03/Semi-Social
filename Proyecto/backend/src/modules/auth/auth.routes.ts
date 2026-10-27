import { randomInt, randomUUID } from 'node:crypto';
import {
  AdminDeleteUserCommand,
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  SignUpCommand
} from '@aws-sdk/client-cognito-identity-provider';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { getTokenVerifier } from '../../auth/token-verifier';
import { query, withTransaction } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler } from '../../utils/http';
import { createAccessToken, createFaceAccessToken } from '../../utils/jwt';
import { hashPassword, verifyPassword } from '../../utils/password';
import { decodeFaceImage, FaceComparisonGateway } from './face-comparison.gateway';

const router = Router();
const cognitoClient = new CognitoIdentityProviderClient({ region: env.AWS_REGION });
const tokenVerifier = getTokenVerifier();
const faceComparison = new FaceComparisonGateway();

const registerSchema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9_.-]+$/),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(320),
  dpi: z.string().trim().min(4).max(30),
  password: z.string().min(8).max(128),
  profilePhotoKey: z.string().trim().max(500),
  profilePhotoUrl: z.string().trim().url().max(1_000)
});
const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1).max(128)
});
const verifySchema = z.object({
  username: z.string().trim().min(1),
  code: z.string().trim().regex(/^\d{6}$/)
});
const resendSchema = z.object({ username: z.string().trim().min(1) });
const faceLoginSchema = z.object({
  username: z.string().trim().min(1),
  image: z.string().trim().min(1).max(7_000_000)
});

interface UserRow {
  id: string;
  username: string;
  email: string;
  full_name: string;
  dpi: string;
  profile_image_key: string | null;
  profile_image_url: string | null;
  password_md5: string;
  email_verified: boolean;
}

function userView(user: UserRow) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    dpi: user.dpi,
    photoUrl: user.profile_image_url
  };
}

async function findUser(identifier: string): Promise<UserRow> {
  const normalized = identifier.trim().toLowerCase();
  const result = await query<UserRow>(
    `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url,
            password_md5, email_verified
     FROM users
     WHERE LOWER(email) = $1 OR LOWER(username) = $1
     LIMIT 1`,
    [normalized]
  );
  if (result.rowCount === 0) {
    throw new AppError(401, 'Credenciales invalidas', 'INVALID_CREDENTIALS');
  }
  return result.rows[0];
}

function cognitoErrorName(error: unknown): string {
  return error instanceof Error ? error.name : '';
}

router.post('/register', asyncHandler(async (request, response) => {
  const input = registerSchema.parse(request.body);
  const email = input.email.toLowerCase();
  const existing = await query(
    `SELECT 1 FROM users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = $2`,
    [input.username, email]
  );
  if ((existing.rowCount ?? 0) > 0) {
    throw new AppError(409, 'El usuario o correo ya existe', 'USER_EXISTS');
  }

  if (env.AUTH_TOKEN_PROVIDER === 'cognito') {
    let cognitoSub: string;
    try {
      const result = await cognitoClient.send(new SignUpCommand({
        ClientId: env.COGNITO_CLIENT_ID,
        Username: email,
        Password: input.password,
        UserAttributes: [
          { Name: 'email', Value: email },
          { Name: 'name', Value: input.fullName },
          { Name: 'custom:DPI', Value: input.dpi }
        ]
      }));
      if (!result.UserSub) {
        throw new Error('Cognito no devolvio UserSub');
      }
      cognitoSub = result.UserSub;
    } catch (error) {
      const name = cognitoErrorName(error);
      console.error('Error de Cognito en registro:', {
        name,
        message: error instanceof Error ? error.message : String(error),
        requestId: (error as { $metadata?: { requestId?: string } }).$metadata?.requestId
      });
      if (name === 'UsernameExistsException') {
        throw new AppError(409, 'El correo ya existe', 'EMAIL_EXISTS');
      }
      if (name === 'InvalidPasswordException') {
        throw new AppError(400, 'La contraseña no cumple la politica de Cognito', 'WEAK_PASSWORD');
      }
      if (name === 'InvalidParameterException' || name === 'UserLambdaValidationException') {
        throw new AppError(400, 'Los datos no cumplen la configuracion de Cognito', 'COGNITO_INVALID_DATA');
      }
      if (name === 'ResourceNotFoundException') {
        throw new AppError(502, 'El User Pool de Cognito no fue encontrado', 'COGNITO_POOL_NOT_FOUND');
      }
      if (name === 'NotAuthorizedException' || name === 'AccessDeniedException') {
        throw new AppError(502, 'AWS rechazo el acceso a Cognito', 'COGNITO_ACCESS_DENIED');
      }
      throw new AppError(502, 'No se pudo registrar el usuario en Cognito', 'COGNITO_SIGNUP_FAILED');
    }

    try {
      await query(
        `INSERT INTO users
          (id, username, email, full_name, dpi, password_md5, profile_image_key,
           profile_image_url, cognito_sub)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          randomUUID(), input.username, email, input.fullName, input.dpi,
          hashPassword(input.password), input.profilePhotoKey, input.profilePhotoUrl, cognitoSub
        ]
      );
    } catch (error) {
      await cognitoClient.send(new AdminDeleteUserCommand({
        UserPoolId: env.COGNITO_USER_POOL_ID,
        Username: email
      })).catch(() => undefined);
      throw error;
    }
    response.status(201).json({
      message: 'Usuario registrado. Revisa tu correo para verificar la cuenta.'
    });
    return;
  }

  const userId = randomUUID();
  const verificationCode = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO users
        (id, username, email, full_name, dpi, password_md5, profile_image_key, profile_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        userId, input.username, email, input.fullName, input.dpi,
        hashPassword(input.password), input.profilePhotoKey, input.profilePhotoUrl
      ]
    );
    await client.query(
      `INSERT INTO email_verifications (id, user_id, code, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
      [randomUUID(), userId, verificationCode]
    );
  });
  response.status(201).json({ message: `Usuario registrado. Codigo local: ${verificationCode}` });
}));

router.post('/confirm', asyncHandler(async (request, response) => {
  const input = verifySchema.parse(request.body);
  if (env.AUTH_TOKEN_PROVIDER === 'cognito') {
    const user = await findUser(input.username);
    try {
      await cognitoClient.send(new ConfirmSignUpCommand({
        ClientId: env.COGNITO_CLIENT_ID,
        Username: user.email,
        ConfirmationCode: input.code
      }));
    } catch {
      throw new AppError(400, 'Codigo de verificacion invalido o vencido', 'INVALID_CODE');
    }
    await query('UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = $1', [user.id]);
    response.json({ message: 'Correo verificado' });
    return;
  }

  await withTransaction(async (client) => {
    const verification = await client.query<{ user_id: string }>(
      `SELECT ev.user_id FROM email_verifications ev
       INNER JOIN users u ON u.id = ev.user_id
       WHERE LOWER(u.username) = LOWER($1) AND ev.code = $2
         AND ev.consumed_at IS NULL AND ev.expires_at > NOW()
       ORDER BY ev.created_at DESC LIMIT 1 FOR UPDATE OF ev`,
      [input.username, input.code]
    );
    if (verification.rowCount === 0) {
      throw new AppError(400, 'Codigo de verificacion invalido o vencido', 'INVALID_CODE');
    }
    await client.query(
      'UPDATE email_verifications SET consumed_at = NOW() WHERE user_id = $1 AND code = $2',
      [verification.rows[0].user_id, input.code]
    );
    await client.query(
      'UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = $1',
      [verification.rows[0].user_id]
    );
  });
  response.json({ message: 'Correo verificado' });
}));

router.post('/resend-code', asyncHandler(async (request, response) => {
  const input = resendSchema.parse(request.body);
  const user = await findUser(input.username);
  if (env.AUTH_TOKEN_PROVIDER === 'cognito') {
    try {
      await cognitoClient.send(new ResendConfirmationCodeCommand({
        ClientId: env.COGNITO_CLIENT_ID,
        Username: user.email
      }));
    } catch {
      throw new AppError(400, 'No se pudo reenviar el codigo', 'COGNITO_RESEND_FAILED');
    }
    response.json({ message: 'Codigo reenviado. Revisa tu correo.' });
    return;
  }

  const verificationCode = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await query(
    `INSERT INTO email_verifications (id, user_id, code, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
    [randomUUID(), user.id, verificationCode]
  );
  response.json({ message: `Codigo reenviado. Codigo local: ${verificationCode}` });
}));

router.post('/login', asyncHandler(async (request, response) => {
  const input = loginSchema.parse(request.body);
  const user = await findUser(input.username);
  if (env.AUTH_TOKEN_PROVIDER === 'cognito') {
    let token: string | undefined;
    try {
      const result = await cognitoClient.send(new InitiateAuthCommand({
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: env.COGNITO_CLIENT_ID,
        AuthParameters: { USERNAME: user.email, PASSWORD: input.password }
      }));
      token = result.AuthenticationResult?.IdToken;
    } catch (error) {
      if (cognitoErrorName(error) === 'UserNotConfirmedException') {
        throw new AppError(
          403,
          'Debes verificar tu correo antes de iniciar sesion',
          'EMAIL_NOT_VERIFIED'
        );
      }
      throw new AppError(401, 'Credenciales invalidas', 'INVALID_CREDENTIALS');
    }
    if (!token) {
      throw new AppError(502, 'Cognito no devolvio un IdToken', 'COGNITO_TOKEN_MISSING');
    }
    const cognitoIdentity = await tokenVerifier.verify(token);
    await query(
      `UPDATE users SET cognito_sub = $1, email_verified = TRUE, updated_at = NOW()
       WHERE id = $2`,
      [cognitoIdentity.id, user.id]
    );
    user.email_verified = true;
    response.json({ token, user: userView(user) });
    return;
  }

  if (!verifyPassword(input.password, user.password_md5)) {
    throw new AppError(401, 'Credenciales invalidas', 'INVALID_CREDENTIALS');
  }
  if (!user.email_verified) {
    throw new AppError(403, 'Debes verificar tu correo antes de iniciar sesion', 'EMAIL_NOT_VERIFIED');
  }
  response.json({
    token: createAccessToken({ id: user.id, username: user.username, email: user.email }),
    user: userView(user)
  });
}));

router.post('/face-login', asyncHandler(async (request, response) => {
  const input = faceLoginSchema.parse(request.body);
  const user = await findUser(input.username);
  if (!user.email_verified) {
    throw new AppError(
      403,
      'Debes verificar tu correo antes de iniciar sesion',
      'EMAIL_NOT_VERIFIED'
    );
  }
  if (!user.profile_image_key || !user.profile_image_key.startsWith('Fotos_Perfil/')) {
    throw new AppError(401, 'No se pudo verificar el rostro', 'FACE_NOT_MATCHED');
  }

  const targetImage = decodeFaceImage(input.image);
  if (!(await faceComparison.matches(user.profile_image_key, targetImage))) {
    throw new AppError(401, 'El rostro no coincide con la foto de perfil', 'FACE_NOT_MATCHED');
  }

  response.json({
    token: createFaceAccessToken({ id: user.id, username: user.username, email: user.email }),
    user: userView(user)
  });
}));

router.get('/me', requireAuth, asyncHandler(async (request, response) => {
  const user = await findUser(request.authUser?.username as string);
  response.json(userView(user));
}));

export { router as authRouter };

import { randomUUID } from 'node:crypto';
import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  CognitoIdentityProviderClient
} from '@aws-sdk/client-cognito-identity-provider';
import { env } from '../src/config/env';
import { closePool, query } from '../src/database/pool';
import { hashPassword } from '../src/utils/password';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}`);
  return value;
}

async function createTestUser(): Promise<void> {
  if (!env.COGNITO_USER_POOL_ID) {
    throw new Error('Este script requiere COGNITO_USER_POOL_ID');
  }
  const username = required('TEST_USER_USERNAME');
  const email = required('TEST_USER_EMAIL').toLowerCase();
  const password = required('TEST_USER_PASSWORD');
  const fullName = required('TEST_USER_FULL_NAME');
  const dpi = required('TEST_USER_DPI');
  const photoKey = required('TEST_USER_PHOTO_KEY');
  const photoUrl = required('TEST_USER_PHOTO_URL');
  const client = new CognitoIdentityProviderClient({ region: env.AWS_REGION });

  try {
    await client.send(new AdminCreateUserCommand({
      UserPoolId: env.COGNITO_USER_POOL_ID,
      Username: email,
      MessageAction: 'SUPPRESS',
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'email_verified', Value: 'true' },
        { Name: 'name', Value: fullName },
        { Name: 'custom:DPI', Value: dpi }
      ]
    }));
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'UsernameExistsException') throw error;
  }

  await client.send(new AdminSetUserPasswordCommand({
    UserPoolId: env.COGNITO_USER_POOL_ID,
    Username: email,
    Password: password,
    Permanent: true
  }));
  await client.send(new AdminUpdateUserAttributesCommand({
    UserPoolId: env.COGNITO_USER_POOL_ID,
    Username: email,
    UserAttributes: [
      { Name: 'email', Value: email },
      { Name: 'email_verified', Value: 'true' },
      { Name: 'name', Value: fullName },
      { Name: 'custom:DPI', Value: dpi }
    ]
  }));
  const cognitoUser = await client.send(new AdminGetUserCommand({
    UserPoolId: env.COGNITO_USER_POOL_ID,
    Username: email
  }));
  const cognitoSub = cognitoUser.UserAttributes?.find((attribute) => attribute.Name === 'sub')?.Value;
  if (!cognitoSub) throw new Error('Cognito no devolvio el atributo sub');

  const existing = await query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = $1 OR LOWER(username) = LOWER($2) LIMIT 1',
    [email, username]
  );
  if ((existing.rowCount ?? 0) > 0) {
    await query(
      `UPDATE users SET username = $1, email = $2, full_name = $3, dpi = $4,
         password_md5 = $5, profile_image_key = $6, profile_image_url = $7,
         cognito_sub = $8, email_verified = TRUE, updated_at = NOW()
       WHERE id = $9`,
      [
        username, email, fullName, dpi, hashPassword(password), photoKey, photoUrl,
        cognitoSub, existing.rows[0].id
      ]
    );
  } else {
    await query(
      `INSERT INTO users
        (id, username, email, full_name, dpi, password_md5, profile_image_key,
         profile_image_url, cognito_sub, email_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)`,
      [
        randomUUID(), username, email, fullName, dpi, hashPassword(password), photoKey,
        photoUrl, cognitoSub
      ]
    );
  }
  console.log(`Usuario de prueba listo: ${username} (${email})`);
}

createTestUser()
  .catch((error: unknown) => {
    console.error('No se pudo crear el usuario de prueba:', error);
    process.exitCode = 1;
  })
  .finally(closePool);

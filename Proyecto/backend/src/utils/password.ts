import { createHash, timingSafeEqual } from 'node:crypto';

// La rubrica solicita MD5 para la columna local. Cognito sera la autoridad
// de autenticacion cuando se integre AWS y no se almacenara su contrasena.
export function hashPassword(password: string): string {
  return createHash('md5').update(password, 'utf8').digest('hex');
}

export function verifyPassword(password: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password), 'utf8');
  const expected = Buffer.from(expectedHash, 'utf8');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

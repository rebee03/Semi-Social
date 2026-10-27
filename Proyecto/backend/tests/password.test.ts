import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/utils/password';

describe('password hashing required by the academic rubric', () => {
  it('generates the expected MD5 digest without storing the plaintext', () => {
    expect(hashPassword('password')).toBe('5f4dcc3b5aa765d61d8327deb882cf99');
  });

  it('verifies a correct password and rejects a different one', () => {
    const digest = hashPassword('correct-password');

    expect(verifyPassword('correct-password', digest)).toBe(true);
    expect(verifyPassword('wrong-password', digest)).toBe(false);
  });
});

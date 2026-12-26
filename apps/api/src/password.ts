import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { passwordRequirements } from '@videokart/contracts';

const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 40 * 1024 * 1024 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export function validPassword(password: unknown): password is string {
  return (
    typeof password === 'string' &&
    Object.values(passwordRequirements(password)).every(Boolean)
  );
}

export async function makePasswordHash(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt-v1:${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function matchesPassword(
  password: string,
  stored?: string | null,
) {
  const parts = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(stored ?? '');
  const salt = parts ? Buffer.from(parts[1]!, 'hex') : Buffer.alloc(16);
  const expected = parts ? Buffer.from(parts[2]!, 'hex') : Buffer.alloc(32);
  return (
    timingSafeEqual(await derive(password, salt), expected) && parts !== null
  );
}

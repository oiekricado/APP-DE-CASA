import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt${derived}$${salt}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [schemeAndHash, salt] = stored.split('$');
  if (!schemeAndHash || !salt) return false;
  const hash = schemeAndHash.replace(/^scrypt/, '');
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

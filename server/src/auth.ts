import { Request, Response, NextFunction } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import { db } from './db';
import { env } from './env';
import { sha256, verifyPassword } from './password';
import { newId, nowIso } from './util';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  color: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

export const COOKIE_NAME = 'casa_session';

export function createSession(userId: string): { token: string; expiresAt: string } {
  const token = newId() + newId().replace(/-/g, '');
  const expiresAt = new Date(Date.now() + env.sessionDays * 86_400_000).toISOString();
  db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(newId(), userId, sha256(token), expiresAt, nowIso());
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso());
  return { token, expiresAt };
}

export function destroySession(token: string | undefined): void {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

export function userFromToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.color
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(sha256(token), nowIso()) as SessionUser | undefined;
  return row ?? null;
}

export function findUserByEmail(email: string): { id: string; password_hash: string } | null {
  const row = db
    .prepare('SELECT id, password_hash FROM users WHERE email = ?')
    .get(email.toLowerCase().trim()) as { id: string; password_hash: string } | undefined;
  return row ?? null;
}

export function checkCredentials(email: string, password: string): SessionUser | null {
  const found = findUserByEmail(email);
  if (!found || !verifyPassword(password, found.password_hash)) return null;
  const user = db
    .prepare('SELECT id, email, name, color FROM users WHERE id = ?')
    .get(found.id) as SessionUser | undefined;
  return user ?? null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = userFromToken(req.cookies?.[COOKIE_NAME]);
  if (!user) {
    res.status(401).json({ error: 'Inicia sesión para continuar', code: 'unauthorized' });
    return;
  }
  req.user = user;
  next();
}

export type AuthedRequest = Request<ParamsDictionary> & { user: SessionUser };

// ── Rate limit sencillo para login ──────────────────────────────────────────
const attempts = new Map<string, { count: number; resetAt: number }>();

export function loginRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 10;
}

export function clearLoginAttempts(ip: string): void {
  attempts.delete(ip);
}

import { Router } from 'express';
import { z } from 'zod';
import {
  COOKIE_NAME,
  checkCredentials,
  clearLoginAttempts,
  createSession,
  destroySession,
  loginRateLimited,
  userFromToken,
} from '../auth';
import { env } from '../env';
import { HttpError } from '../util';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (loginRateLimited(ip)) {
    throw new HttpError(429, 'Demasiados intentos. Espera unos minutos.');
  }
  const schema = z.object({
    email: z.string().email('Email inválido'),
    password: z.string().min(1, 'Escribe tu contraseña'),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');

  const user = checkCredentials(result.data.email, result.data.password);
  if (!user) throw new HttpError(401, 'Email o contraseña incorrectos');

  clearLoginAttempts(ip);
  const { token } = createSession(user.id);
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Con HTTPS (Coolify/Traefik) la cookie se marca Secure; en HTTP local sigue funcionando.
    secure: req.secure,
    maxAge: env.sessionDays * 86_400_000,
    path: '/',
  });
  res.json({ user });
});

authRouter.get('/me', (req, res) => {
  const user = userFromToken(req.cookies?.[COOKIE_NAME]);
  if (!user) {
    res.status(401).json({ error: 'No autenticado', code: 'unauthorized' });
    return;
  }
  res.json({ user });
});

authRouter.post('/logout', (req, res) => {
  destroySession(req.cookies?.[COOKIE_NAME]);
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

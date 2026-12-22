import express, { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './env';
import { db } from './db';
import { authRouter } from './routes/auth';
import { purchasesRouter, ticketsRouter } from './routes/purchases';
import { inventoryRouter } from './routes/inventory';
import { recipesRouter } from './routes/recipes';
import { aiRouter } from './routes/ai';
import { statsRouter } from './routes/stats';
import { settingsRouter } from './routes/settings';
import { personalRouter } from './routes/personal';
import { servicesRouter } from './routes/services';
import { goalsRouter } from './routes/goals';
import { cookbookRouter } from './routes/cookbook';
import { HttpError } from './util';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '16mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, name: 'casa', time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/purchases', purchasesRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/ai', aiRouter);
app.use('/api/recipes', recipesRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/personal', personalRouter);
app.use('/api/services', servicesRouter);
app.use('/api/goals', goalsRouter);
app.use('/api/cookbook', cookbookRouter);
app.use('/api', statsRouter);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada', code: 'not_found' });
});

const webDist = path.resolve(__dirname, '../../web/dist');
const indexFile = path.join(webDist, 'index.html');
if (fs.existsSync(indexFile)) {
  app.use(express.static(webDist, { maxAge: '1h', index: false }));
  app.get('*', (req, res) => {
    res.sendFile(indexFile);
  });
}

app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message, code: error.code ?? 'error' });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'El contenido enviado no es JSON válido.', code: 'bad_json' });
    return;
  }
  if ((error as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ error: 'La foto o el contenido es demasiado grande.', code: 'too_large' });
    return;
  }
  console.error('[casa] error inesperado', error);
  res.status(500).json({ error: 'Algo salió mal. Intenta de nuevo.', code: 'internal' });
});

process.on('unhandledRejection', (reason) => {
  console.error('[casa] promesa rechazada sin manejar (la app sigue viva):', reason);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    try {
      db.close();
    } finally {
      process.exit(0);
    }
  });
}

app.listen(env.port, '0.0.0.0', () => {  console.log(`[casa] escuchando en http://localhost:${env.port}`);
  console.log(`[casa] datos en ${env.dataDir}`);
  console.log(
    `[casa] IA: ${env.ai.provider} · ${env.ai.model || 'sin modelo'} · ${env.ai.apiKey ? 'configurada' : 'sin AI_API_KEY'}`,
  );
});

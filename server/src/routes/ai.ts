import { Router } from 'express';
import { analyzeReceipt } from '../ai';
import { requireAuth } from '../auth';
import { asyncHandler } from '../async';
import { HttpError } from '../util';

export const aiRouter = Router();
aiRouter.use(requireAuth);

const usage = new Map<string, number[]>();

function checkReceiptLimit(userId: string): void {
  const now = Date.now();
  const windowStart = now - 60 * 60_000;
  const recent = (usage.get(userId) ?? []).filter((time) => time > windowStart);
  if (recent.length >= 30) {
    throw new HttpError(429, 'Límite de 30 tickets por hora. Espera un poco.');
  }
  recent.push(now);
  usage.set(userId, recent);
}

aiRouter.post('/receipt', asyncHandler(async (req, res) => {
  checkReceiptLimit(req.user!.id);

  const imageDataUrl = req.body?.imageDataUrl;
  if (typeof imageDataUrl !== 'string' || !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(imageDataUrl)) {
    throw new HttpError(400, 'Adjunta una foto del ticket en JPG, PNG o WebP.');
  }
  const base64 = imageDataUrl.split(',')[1] ?? '';
  const bytes = Math.ceil((base64.length * 3) / 4);
  if (bytes > 9 * 1024 * 1024) {
    throw new HttpError(413, 'La foto es muy pesada. Toma otra con menos resolución.');
  }

  const draft = await analyzeReceipt(imageDataUrl);
  res.json({ draft });
}));

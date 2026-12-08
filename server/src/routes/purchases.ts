import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { db } from '../db';
import { env } from '../env';
import { requireAuth } from '../auth';
import {
  applyInventory,
  imageUrlFor,
  itemsForPurchases,
  normalizeItemInput,
  replaceItems,
  rowToPurchase,
  saveTicketImage,
  sumItems,
  type ItemInput,
  type PurchaseRow,
} from '../purchaseData';
import { HttpError, currentMonth, newId, nowIso, round2, todayInMexico } from '../util';

export const purchasesRouter = Router();
purchasesRouter.use(requireAuth);

const itemSchema = z.object({
  name: z.string().min(1, 'Cada producto necesita nombre'),
  category: z.string().optional(),
  quantity: z.coerce.number().positive().optional(),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().min(0).optional(),
  total: z.coerce.number().min(0).optional(),
  isFood: z.boolean().optional(),
});

const bodySchema = z.object({
  store: z.string().max(120).optional(),
  purchasedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').optional(),
  total: z.coerce.number().min(0).optional(),
  paymentMethod: z.string().max(40).optional(),
  notes: z.string().max(1000).optional(),
  source: z.enum(['manual', 'ticket']).optional(),
  imageDataUrl: z.string().optional(),
  aiRaw: z.string().max(30_000).optional(),
  items: z.array(itemSchema).max(250).default([]),
});

function parseBody<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue?.message ?? 'Datos inválidos');
  }
  return result.data;
}

function loadPurchase(id: string) {
  const row = db
    .prepare(
      `SELECT p.*, u.name AS user_name, u.color AS user_color
       FROM purchases p JOIN users u ON u.id = p.user_id WHERE p.id = ?`,
    )
    .get(id) as PurchaseRow | undefined;
  if (!row) throw new HttpError(404, 'Compra no encontrada');
  const items = itemsForPurchases([id]).get(id) ?? [];
  return rowToPurchase(row, items);
}

purchasesRouter.get('/', (req, res) => {
  const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
    ? req.query.month
    : null;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const store = typeof req.query.store === 'string' ? req.query.store.trim() : '';
  const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));

  const where: string[] = [];
  const params: unknown[] = [];
  if (month) {
    where.push('p.purchased_at LIKE ?');
    params.push(`${month}%`);
  }
  if (q) {
    where.push('(LOWER(p.store) LIKE ? OR LOWER(p.notes) LIKE ? OR EXISTS (SELECT 1 FROM items i WHERE i.purchase_id = p.id AND LOWER(i.name) LIKE ?))');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (store) {
    where.push('p.store = ?');
    params.push(store);
  }

  const rows = db
    .prepare(
      `SELECT p.*, u.name AS user_name, u.color AS user_color
       FROM purchases p JOIN users u ON u.id = p.user_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY p.purchased_at DESC, p.created_at DESC
       LIMIT ?`,
    )
    .all(...params, limit) as PurchaseRow[];

  const items = itemsForPurchases(rows.map((row) => row.id));
  res.json({
    purchases: rows.map((row) => rowToPurchase(row, items.get(row.id) ?? [])),
    stores: (
      db.prepare('SELECT DISTINCT store FROM purchases ORDER BY store COLLATE NOCASE').all() as {
        store: string;
      }[]
    ).map((row) => row.store),
  });
});

purchasesRouter.get('/products/suggest', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const rows = db
    .prepare(
      `SELECT i.name, i.normalized, i.category, i.unit, i.unit_price, i.quantity,
              p.purchased_at, p.store
       FROM items i JOIN purchases p ON p.id = i.purchase_id
       ORDER BY p.purchased_at DESC, p.created_at DESC
       LIMIT 1200`,
    )
    .all() as {
    name: string;
    normalized: string;
    category: string;
    unit: string;
    unit_price: number;
    quantity: number;
    purchased_at: string;
    store: string;
  }[];

  const grouped = new Map<
    string,
    {
      name: string;
      normalized: string;
      category: string;
      unit: string;
      unitPrice: number;
      lastStore: string;
      lastDate: string;
      times: number;
    }
  >();

  for (const row of rows) {
    const existing = grouped.get(row.normalized);
    if (!existing) {
      grouped.set(row.normalized, {
        name: row.name,
        normalized: row.normalized,
        category: row.category,
        unit: row.unit,
        unitPrice: row.unit_price,
        lastStore: row.store,
        lastDate: row.purchased_at,
        times: 1,
      });
    } else {
      existing.times += 1;
    }
  }

  const results = [...grouped.values()]
    .filter((product) => (q ? product.name.toLowerCase().includes(q) : true))
    .sort((a, b) => b.times - a.times || b.lastDate.localeCompare(a.lastDate))
    .slice(0, 15);

  res.json({ products: results });
});

purchasesRouter.get('/products/history/:normalized', (req, res) => {
  const normalized = decodeURIComponent(req.params.normalized);
  const rows = db
    .prepare(
      `SELECT i.name, i.unit, i.quantity, i.unit_price, i.total, p.purchased_at, p.store
       FROM items i JOIN purchases p ON p.id = i.purchase_id
       WHERE i.normalized = ? ORDER BY p.purchased_at ASC`,
    )
    .all(normalized) as {
    name: string;
    unit: string;
    quantity: number;
    unit_price: number;
    total: number;
    purchased_at: string;
    store: string;
  }[];
  res.json({ history: rows });
});

purchasesRouter.get('/:id', (req, res) => {
  res.json({ purchase: loadPurchase(req.params.id) });
});

purchasesRouter.post('/', (req, res) => {
  const body = parseBody(bodySchema, req.body);
  const user = req.user!;
  const id = newId();
  const items = body.items as ItemInput[];
  const normalizedItems = items.map((item, index) => normalizeItemInput(item, index));
  const itemsTotal = sumItems(normalizedItems.map((item) => ({ total: item.total })));
  const total = body.total !== undefined && body.total > 0 ? round2(body.total) : itemsTotal;

  if (total <= 0 && normalizedItems.length === 0) {
    throw new HttpError(400, 'Agrega un total o al menos un producto.');
  }

  let imageFile: string | null = null;
  if (body.imageDataUrl) {
    imageFile = saveTicketImage(id, body.imageDataUrl);
  }

  const create = db.transaction(() => {
    db.prepare(
      `INSERT INTO purchases (id, user_id, store, purchased_at, total, currency, payment_method, notes, source, image_file, ai_raw, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      user.id,
      (body.store || 'Sin tienda').trim().slice(0, 120),
      body.purchasedAt || todayInMexico(),
      total,
      env.currency,
      body.paymentMethod || 'efectivo',
      body.notes ?? '',
      body.source ?? 'manual',
      imageFile,
      body.aiRaw ?? null,
      nowIso(),
      nowIso(),
    );
    replaceItems(id, items);
    applyInventory(id, 1, user.id);
    return id;
  });

  try {
    create();
  } catch (error) {
    if (imageFile) fs.rmSync(path.join(env.ticketsDir, imageFile), { force: true });
    throw error;
  }

  res.status(201).json({ purchase: loadPurchase(id) });
});

purchasesRouter.patch('/:id', (req, res) => {
  const existing = loadPurchase(req.params.id);
  const body = parseBody(bodySchema.partial(), req.body);
  const user = req.user!;

  const update = db.transaction(() => {
    if (body.items) {
      applyInventory(existing.id, -1, user.id);
      db.prepare('DELETE FROM items WHERE purchase_id = ?').run(existing.id);
      replaceItems(existing.id, body.items as ItemInput[]);
      applyInventory(existing.id, 1, user.id);
    }

    const newItems = itemsForPurchases([existing.id]).get(existing.id) ?? [];
    const total =
      body.total !== undefined
        ? round2(body.total)
        : body.items
          ? sumItems(newItems)
          : existing.total;

    db.prepare(
      `UPDATE purchases SET store = ?, purchased_at = ?, total = ?, payment_method = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      (body.store ?? existing.store).trim().slice(0, 120) || 'Sin tienda',
      body.purchasedAt ?? existing.purchasedAt,
      total,
      body.paymentMethod ?? existing.paymentMethod,
      body.notes ?? existing.notes,
      nowIso(),
      existing.id,
    );
  });

  update();
  res.json({ purchase: loadPurchase(existing.id) });
});

purchasesRouter.delete('/:id', (req, res) => {
  const existing = loadPurchase(req.params.id);
  const user = req.user!;
  const remove = db.transaction(() => {
    applyInventory(existing.id, -1, user.id);
    db.prepare('DELETE FROM purchases WHERE id = ?').run(existing.id);
  });
  remove();
  const fileName = existing.imageUrl?.split('/').pop();
  if (fileName && /^[a-f0-9-]+\.(jpg|jpeg|png|webp)$/.test(fileName)) {
    fs.rmSync(path.join(env.ticketsDir, fileName), { force: true });
  }
  res.json({ ok: true });
});

export const ticketsRouter = Router();
ticketsRouter.get('/:file', requireAuth, (req, res) => {
  const file = req.params.file;
  if (!/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/.test(file)) {
    throw new HttpError(400, 'Archivo inválido');
  }
  const full = path.join(env.ticketsDir, file);
  if (!fs.existsSync(full)) throw new HttpError(404, 'Ticket no encontrado');
  res.sendFile(full);
});

export { imageUrlFor, currentMonth };

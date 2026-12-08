import { Router } from 'express';
import { z } from 'zod';
import { db, moveInventory } from '../db';
import { requireAuth } from '../auth';
import { imageUrlFor } from '../purchaseData';
import {
  CATEGORY_LABELS,
  HttpError,
  type Category,
  isFoodCategory,
  newId,
  normalizeCategory,
  normalizeName,
  normalizeUnit,
  nowIso,
  round2,
} from '../util';

export const inventoryRouter = Router();
inventoryRouter.use(requireAuth);

interface InventoryRow {
  id: string;
  normalized: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  is_food: number;
  source: string;
  updated_at: string;
}

function lastPrices(): Map<string, number> {
  const rows = db
    .prepare(
      `SELECT i.normalized, i.unit_price FROM items i JOIN purchases p ON p.id = i.purchase_id
       ORDER BY p.purchased_at DESC LIMIT 4000`,
    )
    .all() as { normalized: string; unit_price: number }[];
  const map = new Map<string, number>();
  for (const row of rows) if (!map.has(row.normalized)) map.set(row.normalized, row.unit_price);
  return map;
}

function serialize(row: InventoryRow, prices: Map<string, number>) {
  const price = prices.get(row.normalized) ?? 0;
  return {
    id: row.id,
    normalized: row.normalized,
    name: row.name,
    category: row.category,
    categoryLabel: CATEGORY_LABELS[row.category as Category] ?? row.category,
    unit: row.unit,
    quantity: row.quantity,
    isFood: Boolean(row.is_food),
    source: row.source,
    updatedAt: row.updated_at,
    lastPrice: price,
    value: round2(price * row.quantity),
    lowStock: row.quantity <= 1,
  };
}

inventoryRouter.get('/', (req, res) => {
  const includeEmpty = req.query.all === '1';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const rows = db
    .prepare(
      `SELECT * FROM inventory
       ${includeEmpty ? '' : 'WHERE quantity > 0'}
       ${q ? `${includeEmpty ? 'WHERE' : 'AND'} LOWER(name) LIKE ?` : ''}
       ORDER BY category ASC, name COLLATE NOCASE ASC`,
    )
    .all(...(q ? [`%${q}%`] : [])) as InventoryRow[];

  const prices = lastPrices();
  const items = rows.map((row) => serialize(row, prices));
  res.json({
    items,
    totalValue: round2(items.reduce((sum, item) => sum + item.value, 0)),
    lowStock: items.filter((item) => item.lowStock).length,
    counts: {
      total: items.length,
      food: items.filter((item) => item.isFood).length,
      nonFood: items.filter((item) => !item.isFood).length,
    },
  });
});

inventoryRouter.post('/', (req, res) => {
  const schema = z.object({
    name: z.string().min(1, 'Ponle nombre al producto').max(120),
    category: z.string().optional(),
    quantity: z.coerce.number().positive().default(1),
    unit: z.string().optional(),
    isFood: z.boolean().optional(),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  const category = normalizeCategory(body.category);
  const isFood = body.isFood ?? isFoodCategory(category);

  moveInventory({
    name: body.name,
    category,
    unit: body.unit ?? 'pza',
    isFood,
    delta: body.quantity,
    reason: 'manual',
    userId: req.user!.id,
  });

  const row = db
    .prepare('SELECT * FROM inventory WHERE normalized = ?')
    .get(normalizeName(body.name)) as InventoryRow | undefined;
  if (!row) throw new HttpError(500, 'No se pudo guardar el producto');
  res.status(201).json({ item: serialize(row, lastPrices()) });
});

inventoryRouter.patch('/:id', (req, res) => {
  const schema = z.object({
    quantity: z.coerce.number().min(0).optional(),
    delta: z.coerce.number().optional(),
    name: z.string().min(1).max(120).optional(),
    category: z.string().optional(),
    unit: z.string().optional(),
    isFood: z.boolean().optional(),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;

  const row = db.prepare('SELECT * FROM inventory WHERE id = ?').get(req.params.id) as
    | InventoryRow
    | undefined;
  if (!row) throw new HttpError(404, 'Producto no encontrado');

  const newQuantity =
    body.quantity !== undefined
      ? round2(Math.max(0, body.quantity))
      : body.delta !== undefined
        ? round2(Math.max(0, row.quantity + body.delta))
        : row.quantity;

  const name = (body.name ?? row.name).trim();
  const normalized = normalizeName(name);
  if (!normalized) throw new HttpError(400, 'Nombre inválido');
  if (normalized !== row.normalized) {
    const clash = db
      .prepare('SELECT id FROM inventory WHERE normalized = ? AND id != ?')
      .get(normalized, row.id);
    if (clash) throw new HttpError(409, 'Ya tienes un producto con ese nombre en la despensa');
  }

  const category = body.category ? normalizeCategory(body.category) : row.category;
  const unit = body.unit ? normalizeUnit(body.unit) : row.unit;
  const isFood = body.isFood !== undefined ? body.isFood : Boolean(row.is_food);

  db.prepare(
    'UPDATE inventory SET name = ?, normalized = ?, category = ?, unit = ?, quantity = ?, is_food = ?, updated_at = ? WHERE id = ?',
  ).run(name, normalized, category, unit, newQuantity, isFood ? 1 : 0, nowIso(), row.id);

  const delta = round2(newQuantity - row.quantity);
  if (delta !== 0) {
    db.prepare(
      'INSERT INTO inventory_log (id, inventory_id, normalized, name, delta, unit, reason, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(newId(), row.id, normalized, name, delta, unit, body.delta !== undefined ? 'consumo' : 'ajuste', req.user!.id, nowIso());
  }

  const updated = db.prepare('SELECT * FROM inventory WHERE id = ?').get(row.id) as InventoryRow;
  res.json({ item: serialize(updated, lastPrices()) });
});

inventoryRouter.delete('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM inventory WHERE id = ?').get(req.params.id) as
    | InventoryRow
    | undefined;
  if (!row) throw new HttpError(404, 'Producto no encontrado');
  db.prepare('DELETE FROM inventory WHERE id = ?').run(row.id);
  db.prepare(
    'INSERT INTO inventory_log (id, inventory_id, normalized, name, delta, unit, reason, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(newId(), row.id, row.normalized, row.name, -row.quantity, row.unit, 'eliminado', req.user!.id, nowIso());
  res.json({ ok: true });
});

inventoryRouter.get('/log/recent', (req, res) => {
  const rows = db
    .prepare(
      `SELECT l.*, u.name AS user_name FROM inventory_log l
       LEFT JOIN users u ON u.id = l.user_id
       ORDER BY l.created_at DESC LIMIT 25`,
    )
    .all() as {
    id: string;
    name: string;
    delta: number;
    unit: string;
    reason: string;
    created_at: string;
    user_name: string | null;
  }[];
  res.json({
    log: rows.map((row) => ({
      id: row.id,
      name: row.name,
      delta: row.delta,
      unit: row.unit,
      reason: row.reason,
      createdAt: row.created_at,
      userName: row.user_name,
    })),
    unused: imageUrlFor(null),
  });
});

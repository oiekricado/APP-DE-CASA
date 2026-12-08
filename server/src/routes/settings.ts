import { Router } from 'express';
import { z } from 'zod';
import { db, getSetting, setSetting } from '../db';
import { requireAuth } from '../auth';
import { aiEnabled, env } from '../env';
import { HttpError, monthLabel, currentMonth } from '../util';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get('/', (req, res) => {
  const users = db
    .prepare('SELECT id, name, email, color FROM users ORDER BY created_at ASC')
    .all() as { id: string; name: string; email: string; color: string }[];
  const counts = db
    .prepare(
      'SELECT (SELECT COUNT(*) FROM purchases) AS purchases, (SELECT COUNT(*) FROM items) AS items, (SELECT COUNT(*) FROM inventory WHERE quantity > 0) AS inventory',
    )
    .get() as { purchases: number; items: number; inventory: number };

  res.json({
    householdName: getSetting('household_name', 'Nuestra casa'),
    currency: getSetting('currency', env.currency),
    monthlyBudget: Number(getSetting('monthly_budget', '0')) || 0,
    month: currentMonth(),
    monthLabel: monthLabel(currentMonth()),
    aiEnabled,
    aiProvider: env.ai.provider,
    aiModel: env.ai.model,
    users,
    counts,
    ticketStorage: env.ticketsDir,
  });
});

settingsRouter.put('/', (req, res) => {
  const schema = z.object({
    monthlyBudget: z.coerce.number().min(0).max(10_000_000).optional(),
    householdName: z.string().min(1).max(60).optional(),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  if (result.data.monthlyBudget !== undefined) {
    setSetting('monthly_budget', String(result.data.monthlyBudget));
  }
  if (result.data.householdName !== undefined) {
    setSetting('household_name', result.data.householdName.trim());
  }
  res.json({ ok: true });
});

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

settingsRouter.get('/export.csv', (req, res) => {
  const rows = db
    .prepare(
      `SELECT p.purchased_at, p.store, p.total AS purchase_total, p.payment_method, p.notes,
              u.name AS user_name, i.name AS item_name, i.category, i.quantity, i.unit,
              i.unit_price, i.total AS item_total
       FROM purchases p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN items i ON i.purchase_id = p.id
       ORDER BY p.purchased_at DESC, p.created_at DESC, i.sort_order ASC`,
    )
    .all() as Record<string, unknown>[];

  const header = [
    'Fecha',
    'Tienda',
    'Total compra',
    'Forma de pago',
    'Notas',
    'Registró',
    'Producto',
    'Categoría',
    'Cantidad',
    'Unidad',
    'Precio unitario',
    'Total producto',
  ];

  const lines = [header.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.purchased_at,
        row.store,
        row.purchase_total,
        row.payment_method,
        row.notes,
        row.user_name,
        row.item_name,
        row.category,
        row.quantity,
        row.unit,
        row.unit_price,
        row.item_total,
      ]
        .map(csvCell)
        .join(','),
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="casa-compras.csv"');
  res.send('\uFEFF' + lines.join('\r\n'));
});

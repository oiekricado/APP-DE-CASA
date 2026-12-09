import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth } from '../auth';
import { personalSummary } from '../finance';
import {
  HttpError,
  PERSONAL_CATEGORY_LABELS,
  currentMonth,
  monthLabel,
  newId,
  normalizePersonalCategory,
  nowIso,
  round2,
  todayInMexico,
} from '../util';

export const personalRouter = Router();
personalRouter.use(requireAuth);

const expenseSchema = z.object({
  description: z.string().trim().min(1, 'Describe el gasto').max(140),
  amount: z.coerce.number().positive('El monto debe ser mayor a cero'),
  category: z.string().optional(),
  spentAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').optional(),
  paymentMethod: z.string().max(40).optional(),
  notes: z.string().max(500).optional(),
});

function readMonth(value: unknown): string {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : currentMonth();
}

interface ExpenseRow {
  id: string;
  user_id: string;
  description: string;
  amount: number;
  category: string;
  spent_at: string;
  payment_method: string;
  notes: string;
  created_at: string;
  user_name: string;
  user_color: string;
}

function serialize(row: ExpenseRow) {
  return {
    id: row.id,
    userId: row.user_id,
    description: row.description,
    amount: row.amount,
    category: row.category,
    categoryLabel: PERSONAL_CATEGORY_LABELS[row.category] ?? row.category,
    spentAt: row.spent_at,
    paymentMethod: row.payment_method,
    notes: row.notes,
    createdAt: row.created_at,
    userName: row.user_name,
    userColor: row.user_color,
  };
}

function loadExpense(id: string): ExpenseRow {
  const row = db
    .prepare(
      `SELECT e.*, u.name AS user_name, u.color AS user_color
       FROM personal_expenses e JOIN users u ON u.id = e.user_id WHERE e.id = ?`,
    )
    .get(id) as ExpenseRow | undefined;
  if (!row) throw new HttpError(404, 'Gasto no encontrado');
  return row;
}

personalRouter.get('/', (req, res) => {
  const month = readMonth(req.query.month);
  const userId = typeof req.query.userId === 'string' ? req.query.userId : '';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const from = `${month}-01`;
  const to = `${month}-31`;

  const where = ['e.spent_at >= ?', 'e.spent_at <= ?'];
  const params: unknown[] = [from, to];
  if (userId) {
    where.push('e.user_id = ?');
    params.push(userId);
  }
  if (category) {
    where.push('e.category = ?');
    params.push(category);
  }

  const rows = db
    .prepare(
      `SELECT e.*, u.name AS user_name, u.color AS user_color
       FROM personal_expenses e JOIN users u ON u.id = e.user_id
       WHERE ${where.join(' AND ')}
       ORDER BY e.spent_at DESC, e.created_at DESC LIMIT 300`,
    )
    .all(...params) as ExpenseRow[];

  const users = db
    .prepare('SELECT id, name, color FROM users ORDER BY created_at ASC')
    .all() as { id: string; name: string; color: string }[];

  res.json({
    month,
    monthLabel: monthLabel(month),
    expenses: rows.map(serialize),
    summary: personalSummary(month),
    users,
  });
});

personalRouter.post('/', (req, res) => {
  const result = expenseSchema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  const id = newId();
  const category = normalizePersonalCategory(body.category);

  db.prepare(
    `INSERT INTO personal_expenses (id, user_id, description, amount, category, spent_at, payment_method, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    req.user!.id,
    body.description,
    round2(body.amount),
    category,
    body.spentAt || todayInMexico(),
    body.paymentMethod || 'efectivo',
    body.notes ?? '',
    nowIso(),
    nowIso(),
  );

  res.status(201).json({ expense: serialize(loadExpense(id)) });
});

personalRouter.patch('/:id', (req, res) => {
  const existing = loadExpense(req.params.id);
  const result = expenseSchema.partial().safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;

  db.prepare(
    `UPDATE personal_expenses SET description = ?, amount = ?, category = ?, spent_at = ?,
       payment_method = ?, notes = ?, updated_at = ? WHERE id = ?`,
  ).run(
    body.description ?? existing.description,
    body.amount !== undefined ? round2(body.amount) : existing.amount,
    body.category ? normalizePersonalCategory(body.category) : existing.category,
    body.spentAt ?? existing.spent_at,
    body.paymentMethod ?? existing.payment_method,
    body.notes ?? existing.notes,
    nowIso(),
    existing.id,
  );

  res.json({ expense: serialize(loadExpense(existing.id)) });
});

personalRouter.delete('/:id', (req, res) => {
  const existing = loadExpense(req.params.id);
  db.prepare('DELETE FROM personal_expenses WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

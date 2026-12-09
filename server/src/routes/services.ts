import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth } from '../auth';
import { serviceDueDate, serviceMonth, type ServiceRow } from '../finance';
import {
  HttpError,
  SERVICE_CATEGORY_LABELS,
  currentMonth,
  monthLabel,
  newId,
  normalizeServiceCategory,
  nowIso,
  round2,
  todayInMexico,
} from '../util';

export const servicesRouter = Router();
servicesRouter.use(requireAuth);

const serviceSchema = z.object({
  name: z.string().trim().min(1, 'Ponle nombre al servicio').max(80),
  category: z.string().optional(),
  provider: z.string().max(80).optional(),
  expectedAmount: z.coerce.number().min(0).max(1_000_000).optional(),
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
  notes: z.string().max(300).optional(),
});

function readMonth(value: unknown): string {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : currentMonth();
}

function serializeService(row: ServiceRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    categoryLabel: SERVICE_CATEGORY_LABELS[row.category] ?? row.category,
    provider: row.provider,
    expectedAmount: round2(row.expected_amount),
    dueDay: row.due_day,
    notes: row.notes,
    active: Boolean(row.active),
  };
}

function loadService(id: string): ServiceRow {
  const row = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as ServiceRow | undefined;
  if (!row) throw new HttpError(404, 'Servicio no encontrado');
  return row;
}

servicesRouter.get('/', (req, res) => {
  const month = readMonth(req.query.month);
  const summary = serviceMonth(month);
  res.json({ ...summary, monthLabel: monthLabel(month) });
});

servicesRouter.post('/', (req, res) => {
  const result = serviceSchema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  const id = newId();

  db.prepare(
    `INSERT INTO services (id, name, category, provider, expected_amount, due_day, active, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(
    id,
    body.name,
    normalizeServiceCategory(body.category),
    body.provider ?? '',
    round2(body.expectedAmount ?? 0),
    body.dueDay ?? 1,
    body.notes ?? '',
    nowIso(),
  );

  res.status(201).json({ service: serializeService(loadService(id)) });
});

servicesRouter.patch('/:id', (req, res) => {
  const existing = loadService(req.params.id);
  const result = serviceSchema.partial().safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;

  db.prepare(
    `UPDATE services SET name = ?, category = ?, provider = ?, expected_amount = ?, due_day = ?, notes = ?
     WHERE id = ?`,
  ).run(
    body.name ?? existing.name,
    body.category ? normalizeServiceCategory(body.category) : existing.category,
    body.provider ?? existing.provider,
    body.expectedAmount !== undefined ? round2(body.expectedAmount) : existing.expected_amount,
    body.dueDay ?? existing.due_day,
    body.notes ?? existing.notes,
    existing.id,
  );

  res.json({ service: serializeService(loadService(existing.id)) });
});

servicesRouter.delete('/:id', (req, res) => {
  const existing = loadService(req.params.id);
  db.prepare('DELETE FROM services WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

const paymentSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/, 'Periodo inválido').optional(),
  amount: z.coerce.number().positive('El monto debe ser mayor a cero'),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').optional(),
  notes: z.string().max(300).optional(),
});

servicesRouter.post('/:id/pay', (req, res) => {
  const service = loadService(req.params.id);
  const result = paymentSchema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  const period = body.period ?? currentMonth();
  const dueDate = serviceDueDate(period, service.due_day);

  db.prepare(
    `INSERT INTO service_payments (id, service_id, period, amount, due_date, paid_at, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(service_id, period) DO UPDATE SET
       amount = excluded.amount,
       due_date = excluded.due_date,
       paid_at = excluded.paid_at,
       notes = excluded.notes`,
  ).run(
    newId(),
    service.id,
    period,
    round2(body.amount),
    dueDate,
    body.paidAt ?? todayInMexico(),
    body.notes ?? '',
    nowIso(),
  );

  res.json({ ...serviceMonth(period), monthLabel: monthLabel(period) });
});

servicesRouter.delete('/:id/pay', (req, res) => {
  const service = loadService(req.params.id);
  const period =
    typeof req.query.period === 'string' && /^\d{4}-\d{2}$/.test(req.query.period)
      ? req.query.period
      : currentMonth();
  db.prepare('DELETE FROM service_payments WHERE service_id = ? AND period = ?').run(
    service.id,
    period,
  );
  res.json({ ...serviceMonth(period), monthLabel: monthLabel(period) });
});

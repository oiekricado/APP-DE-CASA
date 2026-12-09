import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth } from '../auth';
import { generateGoalPlan } from '../ai';
import { aiEnabled } from '../env';
import { getGoal, getGoals, goalPlanningContext } from '../finance';
import {
  HttpError,
  newId,
  nowIso,
  round2,
  todayInMexico,
} from '../util';
import { asyncHandler } from '../async';

export const goalsRouter = Router();
goalsRouter.use(requireAuth);

const goalSchema = z.object({
  name: z.string().trim().min(1, 'Ponle nombre a la meta').max(80),
  emoji: z.string().trim().max(8).optional(),
  targetAmount: z.coerce.number().positive('La meta debe ser mayor a cero'),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  notes: z.string().max(500).optional(),
  initialAmount: z.coerce.number().min(0).optional(),
});

interface ContributionRow {
  id: string;
  goal_id: string;
  user_id: string | null;
  amount: number;
  note: string;
  contributed_at: string;
  created_at: string;
  user_name: string | null;
  user_color: string | null;
}

function contributionsFor(goalId: string) {
  const rows = db
    .prepare(
      `SELECT c.*, u.name AS user_name, u.color AS user_color
       FROM goal_contributions c LEFT JOIN users u ON u.id = c.user_id
       WHERE c.goal_id = ? ORDER BY c.contributed_at DESC, c.created_at DESC`,
    )
    .all(goalId) as ContributionRow[];
  return rows.map((row) => ({
    id: row.id,
    amount: row.amount,
    note: row.note,
    contributedAt: row.contributed_at,
    userName: row.user_name,
    userColor: row.user_color,
  }));
}

function planFor(goalId: string) {
  const row = db
    .prepare('SELECT payload, created_at FROM goal_plans WHERE goal_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(goalId) as { payload: string; created_at: string } | undefined;
  if (!row) return null;
  return { ...(JSON.parse(row.payload) as object), createdAt: row.created_at };
}

goalsRouter.get('/', (req, res) => {
  const goals = getGoals();
  const active = goals.filter((goal) => goal.status !== 'achieved');
  res.json({
    goals,
    aiEnabled,
    summary: {
      count: goals.length,
      activeCount: active.length,
      totalSaved: round2(goals.reduce((sum, goal) => sum + goal.savedAmount, 0)),
      totalTarget: round2(goals.reduce((sum, goal) => sum + goal.targetAmount, 0)),
      monthlyNeeded: round2(active.reduce((sum, goal) => sum + goal.monthlyNeeded, 0)),
    },
  });
});

goalsRouter.post('/', (req, res) => {
  const result = goalSchema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  if (body.targetDate < todayInMexico()) {
    throw new HttpError(400, 'La fecha de la meta debe ser hoy o en el futuro');
  }

  const id = newId();
  const create = db.transaction(() => {
    db.prepare(
      `INSERT INTO goals (id, name, emoji, target_amount, target_date, notes, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      body.name,
      body.emoji || '✈️',
      round2(body.targetAmount),
      body.targetDate,
      body.notes ?? '',
      req.user!.id,
      nowIso(),
      nowIso(),
    );

    if (body.initialAmount && body.initialAmount > 0) {
      db.prepare(
        `INSERT INTO goal_contributions (id, goal_id, user_id, amount, note, contributed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        newId(),
        id,
        req.user!.id,
        round2(body.initialAmount),
        'Ahorro inicial',
        todayInMexico(),
        nowIso(),
      );
    }
  });
  create();

  res.status(201).json({ goal: getGoal(id) });
});

goalsRouter.get('/:id', (req, res) => {
  const goal = getGoal(req.params.id);
  if (!goal) throw new HttpError(404, 'Meta no encontrada');
  res.json({
    goal,
    contributions: contributionsFor(goal.id),
    plan: planFor(goal.id),
    aiEnabled,
  });
});

goalsRouter.patch('/:id', (req, res) => {
  const existing = getGoal(req.params.id);
  if (!existing) throw new HttpError(404, 'Meta no encontrada');
  const result = goalSchema.partial().safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  const targetDate = body.targetDate ?? existing.targetDate;
  if (body.targetDate && targetDate < todayInMexico()) {
    throw new HttpError(400, 'La fecha de la meta debe ser hoy o en el futuro');
  }

  db.prepare(
    `UPDATE goals SET name = ?, emoji = ?, target_amount = ?, target_date = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    body.name ?? existing.name,
    body.emoji || existing.emoji,
    body.targetAmount !== undefined ? round2(body.targetAmount) : existing.targetAmount,
    targetDate,
    body.notes ?? existing.notes,
    nowIso(),
    existing.id,
  );

  if (body.targetAmount !== undefined || body.targetDate !== undefined) {
    db.prepare('DELETE FROM goal_plans WHERE goal_id = ?').run(existing.id);
  }

  res.json({ goal: getGoal(existing.id) });
});

goalsRouter.delete('/:id', (req, res) => {
  const existing = getGoal(req.params.id);
  if (!existing) throw new HttpError(404, 'Meta no encontrada');
  db.prepare('DELETE FROM goals WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

const contributionSchema = z.object({
  amount: z.coerce.number().positive('El aporte debe ser mayor a cero'),
  contributedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').optional(),
  note: z.string().max(200).optional(),
});

goalsRouter.post('/:id/contributions', (req, res) => {
  const goal = getGoal(req.params.id);
  if (!goal) throw new HttpError(404, 'Meta no encontrada');
  const result = contributionSchema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;

  db.prepare(
    `INSERT INTO goal_contributions (id, goal_id, user_id, amount, note, contributed_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId(),
    goal.id,
    req.user!.id,
    round2(body.amount),
    body.note ?? '',
    body.contributedAt || todayInMexico(),
    nowIso(),
  );

  res.status(201).json({ goal: getGoal(goal.id) });
});

goalsRouter.delete('/:id/contributions/:contributionId', (req, res) => {
  const goal = getGoal(req.params.id);
  if (!goal) throw new HttpError(404, 'Meta no encontrada');
  const contribution = db
    .prepare('SELECT id FROM goal_contributions WHERE id = ? AND goal_id = ?')
    .get(req.params.contributionId, goal.id);
  if (!contribution) throw new HttpError(404, 'Aporte no encontrado');
  db.prepare('DELETE FROM goal_contributions WHERE id = ?').run(req.params.contributionId);
  res.json({ goal: getGoal(goal.id) });
});

goalsRouter.post('/:id/plan', asyncHandler(async (req, res) => {
  if (!aiEnabled) {
    throw new HttpError(
      503,
      'Para generar el plan conecta una IA (AI_API_KEY) en las variables de entorno.',
      'ai_disabled',
    );
  }
  const goal = getGoal(req.params.id);
  if (!goal) throw new HttpError(404, 'Meta no encontrada');
  if (goal.status === 'achieved') {
    throw new HttpError(400, 'Esta meta ya está cumplida 🎉');
  }

  const plan = await generateGoalPlan(goalPlanningContext(goal));

  // Coherencia: el acumulado del plan no puede empezar por debajo de lo ya ahorrado.
  if (plan.milestones.length > 0) {
    const needsOffset = plan.milestones[0].cumulative < goal.savedAmount;
    let previous = goal.savedAmount;
    plan.milestones = plan.milestones.map((milestone) => {
      let cumulative = needsOffset
        ? milestone.cumulative + goal.savedAmount
        : milestone.cumulative;
      cumulative = Math.min(goal.targetAmount, cumulative);
      cumulative = Math.max(previous, cumulative);
      previous = cumulative;
      return { ...milestone, cumulative: round2(cumulative) };
    });
  }

  const createdAt = nowIso();
  db.prepare('DELETE FROM goal_plans WHERE goal_id = ?').run(goal.id);
  db.prepare('INSERT INTO goal_plans (id, goal_id, payload, created_at) VALUES (?, ?, ?, ?)').run(
    newId(),
    goal.id,
    JSON.stringify(plan),
    createdAt,
  );

  res.json({ plan: { ...plan, createdAt } });
}));

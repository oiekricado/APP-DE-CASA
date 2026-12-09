import { Router } from 'express';
import { db } from '../db';
import { requireAuth } from '../auth';
import { aiEnabled } from '../env';
import { asyncHandler } from '../async';
import { buildRules, monthlyBudget, savingsContext } from '../insights';
import {
  categoryComparison,
  categoryTotals,
  categoryTotalsRange,
  endOfMonth,
  inventorySnapshot,
  monthSummary,
  monthTotalUntil,
  monthlySeries,
  productStats,
  rangeSummary,
  smallPurchases,
  startOfMonth,
  storeTotals,
  storeTotalsRange,
  today,
} from '../analytics';
import { generateSavings } from '../ai';
import { getGoals, personalSummary, serviceMonth } from '../finance';
import {
  currentMonth,
  monthLabel,
  newId,
  nowIso,
  round2,
  shiftMonth,
} from '../util';

export const statsRouter = Router();
function readMonth(value: unknown): string {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : currentMonth();
}

statsRouter.get('/dashboard', requireAuth, (req, res) => {
  const month = readMonth(req.query.month);
  const summary = monthSummary(month);
  const previous = monthSummary(shiftMonth(month, -1));
  const budget = monthlyBudget();
  const isCurrentMonth = month === currentMonth();
  const currentDay = Number(today().slice(8, 10));
  const comparablePrevious = isCurrentMonth
    ? monthTotalUntil(shiftMonth(month, -1), currentDay)
    : previous.total;

  const recent = db
    .prepare(
      `SELECT p.id, p.store, p.purchased_at, p.total, p.source, p.image_file, u.name AS user_name, u.color AS user_color,
              (SELECT COUNT(*) FROM items i WHERE i.purchase_id = p.id) AS items_count
       FROM purchases p JOIN users u ON u.id = p.user_id
       ORDER BY p.purchased_at DESC, p.created_at DESC LIMIT 6`,
    )
    .all() as {
    id: string;
    store: string;
    purchased_at: string;
    total: number;
    source: string;
    image_file: string | null;
    user_name: string;
    user_color: string;
    items_count: number;
  }[];

  const personal = personalSummary(month);
  const services = serviceMonth(month);
  const goals = getGoals();
  const activeGoals = goals.filter((goal) => goal.status !== 'achieved');
  const goalPreview =
    [...activeGoals].sort((a, b) => {
      const order = { overdue: 0, active: 1, achieved: 2 } as const;
      return order[a.status] - order[b.status] || a.targetDate.localeCompare(b.targetDate);
    })[0] ?? null;

  res.json({
    month,
    monthLabel: monthLabel(month),
    total: summary.total,
    count: summary.count,
    avgTicket: summary.avgTicket,
    previousTotal: comparablePrevious,
    changePct:
      comparablePrevious > 0
        ? round2(((summary.total - comparablePrevious) / comparablePrevious) * 100)
        : null,
    changePartial: isCurrentMonth,
    budget,
    budgetPct: budget > 0 ? round2((summary.total / budget) * 100) : null,
    categories: categoryTotals(month),
    stores: storeTotals(month).slice(0, 5),
    products: productStats(400)
      .filter((product) => product.lastDate >= startOfMonth(month))
      .slice(0, 5),
    recent: recent.map((row) => ({
      id: row.id,
      store: row.store,
      purchasedAt: row.purchased_at,
      total: row.total,
      source: row.source,
      hasImage: Boolean(row.image_file),
      itemsCount: row.items_count,
      userName: row.user_name,
      userColor: row.user_color,
    })),
    pantry: inventorySnapshot(),
    categoryComparison: categoryComparison(month),
    series: monthlySeries(6),
    personal: {
      total: personal.total,
      count: personal.count,
      byUser: personal.byUser,
    },
    services: {
      total: services.totals.total,
      paid: services.totals.paid,
      pending: services.totals.pending,
      pendingCount: services.totals.pendingCount,
      overdueCount: services.totals.overdueCount,
      next: services.next
        ? {
            id: services.next.id,
            name: services.next.name,
            amount: services.next.amount,
            dueDate: services.next.dueDate,
            status: services.next.status,
          }
        : null,
    },
    goals: {
      count: goals.length,
      activeCount: activeGoals.length,
      totalSaved: round2(goals.reduce((sum, goal) => sum + goal.savedAmount, 0)),
      totalTarget: round2(goals.reduce((sum, goal) => sum + goal.targetAmount, 0)),
      next: goalPreview,
    },
  });
});

statsRouter.get('/stats', requireAuth, (req, res) => {
  const months = [3, 6, 12].includes(Number(req.query.months)) ? Number(req.query.months) : 6;
  const current = currentMonth();
  const from = startOfMonth(shiftMonth(current, -(months - 1)));
  const to = endOfMonth(current);
  const summary = rangeSummary(from, to);
  const products = productStats(months * 31);

  const itemsCount = db
    .prepare(
      `SELECT COUNT(*) AS count FROM items i JOIN purchases p ON p.id = i.purchase_id
       WHERE p.purchased_at >= ? AND p.purchased_at < ?`,
    )
    .get(from, to) as { count: number };
  const uniqueProducts = db
    .prepare(
      `SELECT COUNT(DISTINCT i.normalized) AS count FROM items i JOIN purchases p ON p.id = i.purchase_id
       WHERE p.purchased_at >= ? AND p.purchased_at < ?`,
    )
    .get(from, to) as { count: number };

  const priceChanges = products
    .filter((product) => product.priceChangePct !== null && product.priceChangePct !== 0)
    .sort((a, b) => (b.priceChangePct ?? 0) - (a.priceChangePct ?? 0));

  res.json({
    months,
    from,
    to,
    series: monthlySeries(months),
    summary: {
      ...summary,
      itemsCount: itemsCount.count,
      itemsPerTicket: summary.count ? round2(itemsCount.count / summary.count) : 0,
      uniqueProducts: uniqueProducts.count,
    },
    categories: categoryTotalsRange(from, to),
    stores: storeTotalsRange(from, to),
    topProducts: [...products].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 8),
    priceIncreases: priceChanges.filter((product) => (product.priceChangePct ?? 0) > 0).slice(0, 6),
    priceDrops: priceChanges.filter((product) => (product.priceChangePct ?? 0) < 0).slice(-4).reverse(),
    smallPurchases: smallPurchases(current),
  });
});

statsRouter.get('/insights', requireAuth, (req, res) => {
  const month = readMonth(req.query.month);
  const cached = db
    .prepare('SELECT payload, created_at FROM insights WHERE month = ? ORDER BY created_at DESC LIMIT 1')
    .get(month) as { payload: string; created_at: string } | undefined;
  const rules = buildRules(month);

  res.json({
    month,
    rules,
    aiEnabled,
    ai: cached
      ? { ...(JSON.parse(cached.payload) as object), createdAt: cached.created_at }
      : null,
    potentialSaving: round2(rules.reduce((sum, rule) => sum + rule.monthlySaving, 0)),
  });
});

statsRouter.post('/insights/generate', requireAuth, asyncHandler(async (req, res) => {
  const month = readMonth(req.body?.month);
  const analysis = await generateSavings(savingsContext(month));
  db.prepare('DELETE FROM insights WHERE month = ?').run(month);
  db.prepare('INSERT INTO insights (id, month, payload, created_at) VALUES (?, ?, ?, ?)').run(
    newId(),
    month,
    JSON.stringify(analysis),
    nowIso(),
  );
  res.json({ ai: { ...analysis, createdAt: nowIso() }, rules: buildRules(month) });
}));

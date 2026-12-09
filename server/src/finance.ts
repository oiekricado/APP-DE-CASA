import {
  addDays,
  categoryTotalsRange,
  endOfMonth,
  monthSummary,
  productStats,
  rangeMonths,
  rangeSummary,
  smallPurchases,
  startOfMonth,
  today,
} from './analytics';
import { db, getSetting } from './db';
import {
  PERSONAL_CATEGORY_LABELS,
  SERVICE_CATEGORY_LABELS,
  daysBetween,
  round2,
  shiftMonth,
} from './util';

// ── Gastos personales ───────────────────────────────────────────────────────

export interface PersonalUserTotal {
  userId: string;
  name: string;
  color: string;
  total: number;
  count: number;
}

export interface PersonalCategoryTotal {
  category: string;
  label: string;
  total: number;
  pct: number;
}

export interface PersonalSummary {
  month: string;
  total: number;
  count: number;
  previousTotal: number;
  changePct: number | null;
  byUser: PersonalUserTotal[];
  byCategory: PersonalCategoryTotal[];
  series: { month: string; total: number }[];
}

export function personalSummary(month: string): PersonalSummary {
  const from = startOfMonth(month);
  const to = endOfMonth(month);
  const previousMonth = shiftMonth(month, -1);

  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
       FROM personal_expenses WHERE spent_at >= ? AND spent_at < ?`,
    )
    .get(from, to) as { total: number; count: number };

  const previous = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM personal_expenses WHERE spent_at >= ? AND spent_at < ?`,
    )
    .get(
      startOfMonth(previousMonth),
      month === today().slice(0, 7)
        ? addDays(startOfMonth(previousMonth), Number(today().slice(8, 10)))
        : endOfMonth(previousMonth),
    ) as { total: number };

  const byUser = db
    .prepare(
      `SELECT e.user_id, u.name, u.color, SUM(e.amount) AS total, COUNT(*) AS count
       FROM personal_expenses e JOIN users u ON u.id = e.user_id
       WHERE e.spent_at >= ? AND e.spent_at < ?
       GROUP BY e.user_id ORDER BY total DESC`,
    )
    .all(from, to) as { user_id: string; name: string; color: string; total: number; count: number }[];

  const categories = db
    .prepare(
      `SELECT category, SUM(amount) AS total FROM personal_expenses
       WHERE spent_at >= ? AND spent_at < ? GROUP BY category ORDER BY total DESC`,
    )
    .all(from, to) as { category: string; total: number }[];

  const categoryTotal = round2(categories.reduce((sum, row) => sum + row.total, 0));
  const byCategory = categories.map((row) => ({
    category: row.category,
    label: PERSONAL_CATEGORY_LABELS[row.category] ?? row.category,
    total: round2(row.total),
    pct: categoryTotal > 0 ? round2((row.total / categoryTotal) * 100) : 0,
  }));

  const seriesRows = db
    .prepare(
      `SELECT substr(spent_at, 1, 7) AS period, SUM(amount) AS total
       FROM personal_expenses WHERE spent_at >= ? GROUP BY period`,
    )
    .all(startOfMonth(rangeMonths(6)[0])) as { period: string; total: number }[];
  const seriesMap = new Map(seriesRows.map((row) => [row.period, row.total]));

  return {
    month,
    total: round2(totals.total),
    count: totals.count,
    previousTotal: round2(previous.total),
    changePct:
      previous.total > 0 ? round2(((totals.total - previous.total) / previous.total) * 100) : null,
    byUser: byUser.map((row) => ({
      userId: row.user_id,
      name: row.name,
      color: row.color,
      total: round2(row.total),
      count: row.count,
    })),
    byCategory,
    series: rangeMonths(6).map((period) => ({
      month: period,
      total: round2(seriesMap.get(period) ?? 0),
    })),
  };
}

export function personalCategoryTotals(
  from: string,
  to: string,
): { category: string; label: string; total: number }[] {
  const rows = db
    .prepare(
      `SELECT category, SUM(amount) AS total FROM personal_expenses
       WHERE spent_at >= ? AND spent_at < ? GROUP BY category ORDER BY total DESC`,
    )
    .all(from, to) as { category: string; total: number }[];
  return rows.map((row) => ({
    category: row.category,
    label: PERSONAL_CATEGORY_LABELS[row.category] ?? row.category,
    total: round2(row.total),
  }));
}

export function personalRangeTotal(from: string, to: string): number {
  const row = db
    .prepare(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM personal_expenses WHERE spent_at >= ? AND spent_at < ?',
    )
    .get(from, to) as { total: number };
  return round2(row.total);
}

// ── Metas de ahorro ─────────────────────────────────────────────────────────

export interface GoalRow {
  id: string;
  name: string;
  emoji: string;
  target_amount: number;
  target_date: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  saved?: number;
  contributions_count?: number;
  creator_name?: string | null;
}

export type GoalStatus = 'active' | 'achieved' | 'overdue';

export interface GoalProgress {
  id: string;
  name: string;
  emoji: string;
  targetAmount: number;
  savedAmount: number;
  remaining: number;
  progressPct: number;
  targetDate: string;
  daysLeft: number;
  monthsLeft: number;
  monthlyNeeded: number;
  weeklyNeeded: number;
  status: GoalStatus;
  contributionsCount: number;
  notes: string;
  createdBy: string | null;
  creatorName: string | null;
  createdAt: string;
}

export function buildGoalProgress(row: GoalRow): GoalProgress {
  const target = round2(row.target_amount);
  const saved = round2(row.saved ?? 0);
  const remaining = round2(Math.max(0, target - saved));
  const rawDays = daysBetween(today(), row.target_date);
  const daysLeft = Math.max(0, rawDays);
  const monthsLeft = daysLeft > 0 ? Math.max(1, Math.ceil(daysLeft / 30.44)) : 0;
  const weeksLeft = Math.max(1, Math.ceil(daysLeft / 7));
  const monthlyNeeded = remaining > 0 && monthsLeft > 0 ? round2(remaining / monthsLeft) : remaining;
  const status: GoalStatus =
    saved >= target ? 'achieved' : rawDays < 0 ? 'overdue' : 'active';

  return {
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    targetAmount: target,
    savedAmount: saved,
    remaining,
    progressPct: target > 0 ? Math.min(100, round2((saved / target) * 100)) : 0,
    targetDate: row.target_date,
    daysLeft,
    monthsLeft,
    monthlyNeeded,
    weeklyNeeded: remaining > 0 ? round2(remaining / weeksLeft) : 0,
    status,
    contributionsCount: row.contributions_count ?? 0,
    notes: row.notes,
    createdBy: row.created_by,
    creatorName: row.creator_name ?? null,
    createdAt: row.created_at,
  };
}

export function getGoals(): GoalProgress[] {
  const rows = db
    .prepare(
      `SELECT g.*, COALESCE(c.saved, 0) AS saved, COALESCE(c.count, 0) AS contributions_count,
              u.name AS creator_name
       FROM goals g
       LEFT JOIN (
         SELECT goal_id, SUM(amount) AS saved, COUNT(*) AS count
         FROM goal_contributions GROUP BY goal_id
       ) c ON c.goal_id = g.id
       LEFT JOIN users u ON u.id = g.created_by
       ORDER BY g.target_date ASC, g.created_at ASC`,
    )
    .all() as GoalRow[];

  const order: Record<GoalStatus, number> = { overdue: 0, active: 1, achieved: 2 };
  return rows
    .map(buildGoalProgress)
    .sort((a, b) => order[a.status] - order[b.status] || a.targetDate.localeCompare(b.targetDate));
}

export function getGoal(id: string): GoalProgress | null {
  const row = db
    .prepare(
      `SELECT g.*, COALESCE(c.saved, 0) AS saved, COALESCE(c.count, 0) AS contributions_count,
              u.name AS creator_name
       FROM goals g
       LEFT JOIN (
         SELECT goal_id, SUM(amount) AS saved, COUNT(*) AS count
         FROM goal_contributions GROUP BY goal_id
       ) c ON c.goal_id = g.id
       LEFT JOIN users u ON u.id = g.created_by
       WHERE g.id = ?`,
    )
    .get(id) as GoalRow | undefined;
  return row ? buildGoalProgress(row) : null;
}

// ── Servicios ───────────────────────────────────────────────────────────────

export interface ServiceRow {
  id: string;
  name: string;
  category: string;
  provider: string;
  expected_amount: number;
  due_day: number;
  active: number;
  notes: string;
  created_at: string;
}

export interface ServicePaymentRow {
  id: string;
  service_id: string;
  period: string;
  amount: number;
  due_date: string;
  paid_at: string | null;
  notes: string;
  created_at: string;
}

export interface ServiceMonthItem {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  provider: string;
  expectedAmount: number;
  amount: number;
  dueDay: number;
  dueDate: string;
  paidAt: string | null;
  status: 'pagado' | 'pendiente' | 'vencido';
  hasPayment: boolean;
  notes: string;
}

export interface ServiceHistoryItem {
  period: string;
  total: number;
  paid: number;
}

export interface ServiceMonthSummary {
  month: string;
  services: ServiceMonthItem[];
  totals: {
    total: number;
    paid: number;
    pending: number;
    pendingCount: number;
    overdueCount: number;
    overdueAmount: number;
  };
  next: ServiceMonthItem | null;
  history: ServiceHistoryItem[];
}

export function serviceDueDate(period: string, dueDay: number): string {
  const [year, month] = period.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(Math.max(1, Math.round(dueDay)), lastDay);
  return `${period}-${String(day).padStart(2, '0')}`;
}

export function serviceMonth(month: string): ServiceMonthSummary {
  const serviceRows = db
    .prepare('SELECT * FROM services WHERE active = 1 ORDER BY due_day ASC, name COLLATE NOCASE ASC')
    .all() as ServiceRow[];
  const paymentRows = db
    .prepare('SELECT * FROM service_payments WHERE period = ?')
    .all(month) as ServicePaymentRow[];
  const payments = new Map(paymentRows.map((row) => [row.service_id, row]));

  const services: ServiceMonthItem[] = serviceRows.map((service) => {
    const payment = payments.get(service.id);
    const amount = round2(payment?.amount ?? service.expected_amount);
    const dueDate = payment?.due_date ?? serviceDueDate(month, service.due_day);
    const paidAt = payment?.paid_at ?? null;
    const status: ServiceMonthItem['status'] = paidAt
      ? 'pagado'
      : today() > dueDate
        ? 'vencido'
        : 'pendiente';
    return {
      id: service.id,
      name: service.name,
      category: service.category,
      categoryLabel: SERVICE_CATEGORY_LABELS[service.category] ?? service.category,
      provider: service.provider,
      expectedAmount: round2(service.expected_amount),
      amount,
      dueDay: service.due_day,
      dueDate,
      paidAt,
      status,
      hasPayment: Boolean(payment),
      notes: service.notes,
    };
  });

  const total = round2(services.reduce((sum, service) => sum + service.amount, 0));
  const paid = round2(
    services.filter((service) => service.paidAt).reduce((sum, service) => sum + service.amount, 0),
  );
  const pendingItems = services.filter((service) => !service.paidAt);
  const overdueItems = services.filter((service) => service.status === 'vencido');
  const next = [...pendingItems].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;

  const historyRows = db
    .prepare(
      `SELECT period, SUM(amount) AS total,
              SUM(CASE WHEN paid_at IS NOT NULL THEN amount ELSE 0 END) AS paid
       FROM service_payments WHERE period >= ?
       GROUP BY period`,
    )
    .all(rangeMonths(6)[0]) as { period: string; total: number; paid: number }[];
  const historyMap = new Map(historyRows.map((row) => [row.period, row]));

  return {
    month,
    services,
    totals: {
      total,
      paid,
      pending: round2(total - paid),
      pendingCount: pendingItems.length,
      overdueCount: overdueItems.length,
      overdueAmount: round2(overdueItems.reduce((sum, service) => sum + service.amount, 0)),
    },
    next,
    history: rangeMonths(6).map((period) => ({
      period,
      total: round2(historyMap.get(period)?.total ?? 0),
      paid: round2(historyMap.get(period)?.paid ?? 0),
    })),
  };
}

export function servicesMonthlyAverage(months = 3): number {
  const from = shiftMonth(today().slice(0, 7), -(months - 1));
  const row = db
    .prepare(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM service_payments WHERE period >= ?',
    )
    .get(from) as { total: number };
  return round2(row.total / months);
}

// ── Contexto para el plan de una meta ───────────────────────────────────────

export function goalPlanningContext(goal: GoalProgress) {
  const current = today().slice(0, 7);
  const from = startOfMonth(shiftMonth(current, -2));
  const to = endOfMonth(current);
  const months = 3;

  const householdSummary = rangeSummary(from, to);
  const householdCategories = categoryTotalsRange(from, to).map((category) => ({
    category: category.label,
    monthlyAverage: round2(category.total / months),
  }));
  const personalTotal = personalRangeTotal(from, to);
  const personalCategories = personalCategoryTotals(from, to).map((category) => ({
    category: category.label,
    monthlyAverage: round2(category.total / months),
  }));
  const servicesAverage = servicesMonthlyAverage(months);
  const budget = Number(getSetting('monthly_budget', '0')) || 0;
  const currentMonth = monthSummary(current);
  const small = smallPurchases(current);

  const priceIncreases = productStats(120)
    .filter((product) => (product.priceChangePct ?? 0) >= 5)
    .slice(0, 8)
    .map((product) => ({
      product: product.name,
      unit: product.unit,
      lastPrice: product.lastPrice,
      changePct: product.priceChangePct,
      store: product.lastStore,
      monthlyQuantity: product.monthlyQty,
    }));

  return {
    country: 'México',
    currency: 'MXN',
    goal: {
      name: goal.name,
      targetAmount: goal.targetAmount,
      savedAmount: goal.savedAmount,
      remaining: goal.remaining,
      targetDate: goal.targetDate,
      daysLeft: goal.daysLeft,
      monthsLeft: goal.monthsLeft,
      monthlyNeeded: goal.monthlyNeeded,
      weeklyNeeded: goal.weeklyNeeded,
    },
    budget,
    household: {
      monthlyAverage: round2(householdSummary.total / months),
      monthsAnalyzed: months,
      currentMonthSpent: currentMonth.total,
      categories: householdCategories,
      smallPurchases: small,
    },
    personal: {
      monthlyAverage: round2(personalTotal / months),
      categories: personalCategories,
    },
    services: {
      monthlyAverage: servicesAverage,
    },
    priceIncreases,
  };
}

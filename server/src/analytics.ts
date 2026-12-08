import { db } from './db';
import { CATEGORIES, CATEGORY_LABELS, type Category, round2, shiftMonth, todayInMexico } from './util';

interface ItemRecord {
  name: string;
  normalized: string;
  category: string;
  unit: string;
  unit_price: number;
  quantity: number;
  total: number;
  purchased_at: string;
  store: string;
}

export interface ProductStat {
  normalized: string;
  name: string;
  category: string;
  unit: string;
  times: number;
  quantity: number;
  totalSpent: number;
  lastPrice: number;
  avgPrice: number;
  prevPrice: number | null;
  priceChangePct: number | null;
  monthlyQty: number;
  lastDate: string;
  lastStore: string;
  stores: { store: string; price: number; date: string }[];
}

export function today(): string {
  return todayInMexico();
}

export function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function startOfMonth(month: string): string {
  return `${month}-01`;
}

export function endOfMonth(month: string): string {
  return `${shiftMonth(month, 1)}-01`;
}

export function monthFromDate(date: string): string {
  return date.slice(0, 7);
}

export function rangeMonths(months: number): string[] {
  const current = today().slice(0, 7);
  return Array.from({ length: months }, (_, index) => shiftMonth(current, index - months + 1));
}

export function itemRecords(from: string, to: string, store?: string): ItemRecord[] {
  return db
    .prepare(
      `SELECT i.name, i.normalized, i.category, i.unit, i.unit_price, i.quantity, i.total,
              p.purchased_at, p.store
       FROM items i JOIN purchases p ON p.id = i.purchase_id
       WHERE p.purchased_at >= ? AND p.purchased_at < ?
       ${store ? 'AND p.store = ?' : ''}
       ORDER BY p.purchased_at ASC, p.created_at ASC`,
    )
    .all(...(store ? [from, to, store] : [from, to])) as ItemRecord[];
}

export function productStats(days = 120, store?: string): ProductStat[] {
  const to = addDays(today(), 1);
  const from = addDays(today(), -days);
  const records = itemRecords(from, to, store);
  const groups = new Map<string, ItemRecord[]>();

  for (const record of records) {
    const list = groups.get(record.normalized) ?? [];
    list.push(record);
    groups.set(record.normalized, list);
  }

  const stats: ProductStat[] = [];
  for (const [normalized, list] of groups) {
    if (!normalized) continue;
    const latest = list[list.length - 1];
    const priceOf = (record: ItemRecord) =>
      record.unit_price || (record.quantity > 0 ? record.total / record.quantity : 0);

    const prices = list.map(priceOf).filter((price) => price > 0);
    const lastPrice = round2(prices[prices.length - 1] ?? 0);
    const previousPrices = prices.slice(0, -1);
    const prevPrice = previousPrices.length
      ? round2(previousPrices.slice(-2).reduce((sum, price) => sum + price, 0) / Math.min(2, previousPrices.length))
      : null;

    const sameUnit = list.length >= 2 && list[list.length - 2].unit === latest.unit;
    const priceChangePct =
      prevPrice && prevPrice > 0 && sameUnit ? round2(((lastPrice - prevPrice) / prevPrice) * 100) : null;

    const stores = new Map<string, { store: string; price: number; date: string }>();
    for (const record of list) {
      if (record.unit !== latest.unit) continue;
      const price = priceOf(record);
      if (price > 0 && !stores.has(record.store)) {
        stores.set(record.store, { store: record.store, price: round2(price), date: record.purchased_at });
      }
    }

    const totalSpent = round2(list.reduce((sum, record) => sum + record.total, 0));
    const totalQty = list.reduce((sum, record) => sum + record.quantity, 0);
    const weighted = list.reduce((sum, record) => sum + priceOf(record) * record.quantity, 0);

    stats.push({
      normalized,
      name: latest.name,
      category: latest.category,
      unit: latest.unit,
      times: list.length,
      quantity: round2(totalQty),
      totalSpent,
      lastPrice,
      avgPrice: totalQty > 0 ? round2(weighted / totalQty) : 0,
      prevPrice,
      priceChangePct,
      monthlyQty: round2((totalQty / days) * 30),
      lastDate: latest.purchased_at,
      lastStore: latest.store,
      stores: [...stores.values()],
    });
  }

  return stats.sort((a, b) => b.times - a.times || b.totalSpent - a.totalSpent);
}

export interface MonthSummary {
  month: string;
  total: number;
  count: number;
  avgTicket: number;
}

export function monthSummary(month: string): MonthSummary {
  const row = db
    .prepare(
      'SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS count FROM purchases WHERE purchased_at >= ? AND purchased_at < ?',
    )
    .get(startOfMonth(month), endOfMonth(month)) as { total: number; count: number };
  return {
    month,
    total: round2(row.total),
    count: row.count,
    avgTicket: row.count ? round2(row.total / row.count) : 0,
  };
}

/** Total del mes hasta el día indicado (incluido), para comparar meses en curso. */
export function monthTotalUntil(month: string, day: number): number {
  const from = startOfMonth(month);
  const limit = endOfMonth(month);
  const candidate = addDays(from, Math.max(1, day));
  const to = candidate < limit ? candidate : limit;
  const row = db
    .prepare(
      'SELECT COALESCE(SUM(total), 0) AS total FROM purchases WHERE purchased_at >= ? AND purchased_at < ?',
    )
    .get(from, to) as { total: number };
  return round2(row.total);
}

export interface CategoryTotal {
  category: Category;
  label: string;
  total: number;
  pct: number;
}

export function categoryTotals(month: string): CategoryTotal[] {
  const rows = db
    .prepare(
      `SELECT i.category, SUM(i.total) AS total
       FROM items i JOIN purchases p ON p.id = i.purchase_id
       WHERE p.purchased_at >= ? AND p.purchased_at < ?
       GROUP BY i.category`,
    )
    .all(startOfMonth(month), endOfMonth(month)) as { category: string; total: number }[];

  const withoutItems = db
    .prepare(
      `SELECT COALESCE(SUM(p.total), 0) AS total FROM purchases p
       WHERE p.purchased_at >= ? AND p.purchased_at < ?
       AND NOT EXISTS (SELECT 1 FROM items i WHERE i.purchase_id = p.id)`,
    )
    .get(startOfMonth(month), endOfMonth(month)) as { total: number };

  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.category, (totals.get(row.category) ?? 0) + row.total);
  if (withoutItems.total > 0) totals.set('otros', (totals.get('otros') ?? 0) + withoutItems.total);

  const all = round2([...totals.values()].reduce((sum, value) => sum + value, 0));
  return [...totals.entries()]
    .map(([category, total]) => ({
      category: category as Category,
      label: CATEGORY_LABELS[category as Category] ?? category,
      total: round2(total),
      pct: all > 0 ? round2((total / all) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function storeTotals(month: string): { store: string; total: number; count: number }[] {
  return db
    .prepare(
      `SELECT store, SUM(total) AS total, COUNT(*) AS count
       FROM purchases WHERE purchased_at >= ? AND purchased_at < ?
       GROUP BY store ORDER BY total DESC`,
    )
    .all(startOfMonth(month), endOfMonth(month)) as { store: string; total: number; count: number }[];
}

export function monthlySeries(months: number): { month: string; total: number; count: number }[] {
  const list = rangeMonths(months);
  const rows = db
    .prepare(
      `SELECT substr(purchased_at, 1, 7) AS month, SUM(total) AS total, COUNT(*) AS count
       FROM purchases WHERE purchased_at >= ? GROUP BY month`,
    )
    .all(startOfMonth(list[0])) as { month: string; total: number; count: number }[];
  const map = new Map(rows.map((row) => [row.month, row]));
  return list.map((month) => ({
    month,
    total: round2(map.get(month)?.total ?? 0),
    count: map.get(month)?.count ?? 0,
  }));
}

export interface ReceiptAggregate {
  count: number;
  sum: number;
  share: number;
}

export function smallPurchases(month: string, threshold = 120): ReceiptAggregate {
  const totalRow = db
    .prepare('SELECT COALESCE(SUM(total), 0) AS total FROM purchases WHERE purchased_at >= ? AND purchased_at < ?')
    .get(startOfMonth(month), endOfMonth(month)) as { total: number };
  const small = db
    .prepare(
      'SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS sum FROM purchases WHERE purchased_at >= ? AND purchased_at < ? AND total <= ?',
    )
    .get(startOfMonth(month), endOfMonth(month), threshold) as { count: number; sum: number };
  return {
    count: small.count,
    sum: round2(small.sum),
    share: totalRow.total > 0 ? round2((small.sum / totalRow.total) * 100) : 0,
  };
}

export function topProducts(month: string, limit = 5): ProductStat[] {
  const stats = productStats(120);
  return stats
    .filter((product) => product.lastDate >= startOfMonth(month))
    .slice(0, limit);
}

export function categoryComparison(month: string): { category: Category; label: string; current: number; previous: number }[] {
  const current = categoryTotals(month);
  const previous = categoryTotals(shiftMonth(month, -1));
  const map = new Map(current.map((row) => [row.category, row.total]));
  for (const row of previous) {
    if (!map.has(row.category)) map.set(row.category, 0);
  }
  const prevMap = new Map(previous.map((row) => [row.category, row.total]));
  return [...map.entries()]
    .map(([category, total]) => ({
      category,
      label: CATEGORY_LABELS[category],
      current: round2(total),
      previous: round2(prevMap.get(category) ?? 0),
    }))
    .sort((a, b) => b.current - a.current);
}

export function categoryTotalsRange(from: string, to: string): CategoryTotal[] {
  const rows = db
    .prepare(
      `SELECT i.category, SUM(i.total) AS total
       FROM items i JOIN purchases p ON p.id = i.purchase_id
       WHERE p.purchased_at >= ? AND p.purchased_at < ?
       GROUP BY i.category`,
    )
    .all(from, to) as { category: string; total: number }[];

  const withoutItems = db
    .prepare(
      `SELECT COALESCE(SUM(p.total), 0) AS total FROM purchases p
       WHERE p.purchased_at >= ? AND p.purchased_at < ?
       AND NOT EXISTS (SELECT 1 FROM items i WHERE i.purchase_id = p.id)`,
    )
    .get(from, to) as { total: number };

  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.category, (totals.get(row.category) ?? 0) + row.total);
  if (withoutItems.total > 0) totals.set('otros', (totals.get('otros') ?? 0) + withoutItems.total);

  const all = round2([...totals.values()].reduce((sum, value) => sum + value, 0));
  return [...totals.entries()]
    .map(([category, total]) => ({
      category: category as Category,
      label: CATEGORY_LABELS[category as Category] ?? category,
      total: round2(total),
      pct: all > 0 ? round2((total / all) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function storeTotalsRange(from: string, to: string): { store: string; total: number; count: number }[] {
  return db
    .prepare(
      `SELECT store, SUM(total) AS total, COUNT(*) AS count
       FROM purchases WHERE purchased_at >= ? AND purchased_at < ?
       GROUP BY store ORDER BY total DESC`,
    )
    .all(from, to) as { store: string; total: number; count: number }[];
}

export function rangeSummary(from: string, to: string): { total: number; count: number; avgTicket: number } {
  const row = db
    .prepare(
      'SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS count FROM purchases WHERE purchased_at >= ? AND purchased_at < ?',
    )
    .get(from, to) as { total: number; count: number };
  return {
    total: round2(row.total),
    count: row.count,
    avgTicket: row.count ? round2(row.total / row.count) : 0,
  };
}

export interface InventorySnapshot {
  items: number;
  lowStock: number;
  foodItems: number;
  value: number;
}

export function inventorySnapshot(): InventorySnapshot {
  const rows = db
    .prepare('SELECT normalized, quantity, is_food FROM inventory WHERE quantity > 0')
    .all() as { normalized: string; quantity: number; is_food: number }[];

  const priceRows = db
    .prepare(
      `SELECT i.normalized, i.unit_price FROM items i JOIN purchases p ON p.id = i.purchase_id
       ORDER BY p.purchased_at DESC LIMIT 4000`,
    )
    .all() as { normalized: string; unit_price: number }[];

  const lastPrice = new Map<string, number>();
  for (const row of priceRows) {
    if (!lastPrice.has(row.normalized)) lastPrice.set(row.normalized, row.unit_price);
  }

  return {
    items: rows.length,
    lowStock: rows.filter((row) => row.quantity <= 1).length,
    foodItems: rows.filter((row) => row.is_food === 1).length,
    value: round2(rows.reduce((sum, row) => sum + row.quantity * (lastPrice.get(row.normalized) ?? 0), 0)),
  };
}

export const CATEGORY_ORDER = CATEGORIES;

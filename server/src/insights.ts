import {
  categoryComparison,
  monthSummary,
  productStats,
  smallPurchases,
  storeTotals,
  monthlySeries,
} from './analytics';
import { getSetting } from './db';
import { round2, shiftMonth } from './util';

export interface RuleInsight {
  id: string;
  type: 'price-up' | 'store' | 'frequent' | 'impulse' | 'category' | 'budget' | 'empty' | 'good';
  tone: 'warn' | 'good' | 'info';
  title: string;
  detail: string;
  monthlySaving: number;
}

const money = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 0,
});

const money2 = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function monthlyBudget(): number {
  return Number(getSetting('monthly_budget', '0')) || 0;
}

export function buildRules(month: string): RuleInsight[] {
  const rules: RuleInsight[] = [];
  const budget = monthlyBudget();
  const current = monthSummary(month);
  const previous = monthSummary(shiftMonth(month, -1));
  const products = productStats(120);

  // 1. Productos que subieron de precio
  const risers = products
    .filter((product) => product.priceChangePct !== null && product.priceChangePct >= 7 && product.prevPrice)
    .map((product) => ({
      product,
      saving: round2(((product.lastPrice - (product.prevPrice ?? 0)) * product.monthlyQty) || 0),
    }))
    .sort((a, b) => b.saving - a.saving)
    .slice(0, 3);

  for (const { product, saving } of risers) {
    rules.push({
      id: `price-${product.normalized}`,
      type: 'price-up',
      tone: 'warn',
      title: `${product.name} subió ${Math.round(product.priceChangePct ?? 0)}%`,
      detail: `Pasó de ${money2.format(product.prevPrice ?? 0)} a ${money2.format(product.lastPrice)} en ${product.lastStore}. Con lo que compras al mes, son ${money.format(saving)} extra.`,
      monthlySaving: saving,
    });
  }

  // 2. Mismo producto más barato en otra tienda
  const storeCandidates = products
    .filter((product) => product.stores.length >= 2)
    .map((product) => {
      const sorted = [...product.stores].sort((a, b) => a.price - b.price);
      const cheapest = sorted[0];
      const priciest = sorted[sorted.length - 1];
      return {
        product,
        cheapest,
        priciest,
        diff: round2(priciest.price - cheapest.price),
        saving: round2((priciest.price - cheapest.price) * product.monthlyQty),
      };
    })
    .filter((candidate) => candidate.diff > 0)
    .sort((a, b) => b.saving - a.saving);

  for (const candidate of storeCandidates.slice(0, 2)) {
    if (candidate.saving < 2) continue;
    rules.push({
      id: `store-${candidate.product.normalized}`,
      type: 'store',
      tone: 'warn',
      title: `${candidate.product.name} está más barato en ${candidate.cheapest.store}`,
      detail: `En ${candidate.cheapest.store} cuesta ${money2.format(candidate.cheapest.price)} y en ${candidate.priciest.store} ${money2.format(candidate.priciest.price)}. Ahorrarías ${money.format(candidate.saving)} al mes comprándolo ahí.`,
      monthlySaving: candidate.saving,
    });
  }

  // 3. Compras muy frecuentes → mayoreo
  const frequent = products.filter((product) => product.times >= 4).slice(0, 2);
  if (frequent.length > 0) {
    rules.push({
      id: 'frequent',
      type: 'frequent',
      tone: 'info',
      title: 'Hay productos que compras casi cada semana',
      detail: `${frequent.map((product) => product.name).join(' y ')} aparecen ${frequent.map((product) => product.times).join(' y ')} veces en los últimos 4 meses. Comprarlos en mayor cantidad o al mayoreo suele bajar el precio unitario.`,
      monthlySaving: 0,
    });
  }

  // 4. Compras hormiga
  const small = smallPurchases(month);
  if (small.count >= 4 && small.share >= 20) {
    rules.push({
      id: 'impulse',
      type: 'impulse',
      tone: 'warn',
      title: `${small.count} compras pequeñas suman ${money.format(small.sum)}`,
      detail: `Son el ${Math.round(small.share)}% de lo gastado este mes. Juntar los mandados en una sola salida y llevar lista evita estos extras.`,
      monthlySaving: round2(small.sum * 0.25),
    });
  }

  // 5. Categoría que más creció
  const categories = categoryComparison(month).filter((category) => category.current > 0);
  const growth = categories
    .map((category) => ({
      ...category,
      diff: round2(category.current - category.previous),
      pct: category.previous > 0 ? round2(((category.current - category.previous) / category.previous) * 100) : 0,
    }))
    .sort((a, b) => b.diff - a.diff)[0];

  if (growth && growth.diff > 150 && growth.pct > 12) {
    rules.push({
      id: `category-${growth.category}`,
      type: 'category',
      tone: 'info',
      title: `${growth.label} creció ${Math.round(growth.pct)}% este mes`,
      detail: `Llevas ${money.format(growth.current)} contra ${money.format(growth.previous)} el mes pasado (+${money.format(growth.diff)}). Revisa si hubo una compra grande o si se está volviendo un gasto recurrente.`,
      monthlySaving: 0,
    });
  }

  // 6. Presupuesto
  if (budget > 0) {
    const pct = Math.round((current.total / budget) * 100);
    if (current.total > budget) {
      rules.push({
        id: 'budget-over',
        type: 'budget',
        tone: 'warn',
        title: `Te pasaste ${money.format(current.total - budget)} del presupuesto`,
        detail: `Gastaste ${money.format(current.total)} de ${money.format(budget)} (${pct}%). Ajusta las compras de la última semana o mueve el presupuesto si se quedó corto.`,
        monthlySaving: 0,
      });
    } else if (pct >= 80) {
      rules.push({
        id: 'budget-close',
        type: 'budget',
        tone: 'warn',
        title: `Ya usaste el ${pct}% del presupuesto`,
        detail: `Te quedan ${money.format(Math.max(0, budget - current.total))} para terminar el mes. Prioriza despensa y evita compras de antojo.`,
        monthlySaving: 0,
      });
    } else {
      rules.push({
        id: 'budget-ok',
        type: 'budget',
        tone: 'good',
        title: `Van bien: ${pct}% del presupuesto`,
        detail: `Llevas ${money.format(current.total)} de ${money.format(budget)}. Si mantienes el ritmo, cerrarás con margen.`,
        monthlySaving: 0,
      });
    }
  }

  if (current.count === 0) {
    rules.push({
      id: 'empty',
      type: 'empty',
      tone: 'info',
      title: 'Todavía no hay compras este mes',
      detail: 'Registra tu primer ticket para empezar a ver patrones, precios y recomendaciones.',
      monthlySaving: 0,
    });
  } else if (risers.length === 0 && storeCandidates.length === 0 && previous.count > 0) {
    rules.push({
      id: 'good',
      type: 'good',
      tone: 'good',
      title: 'Sin aumentos raros de precio',
      detail: 'No detectamos productos que hayan subido más del 7% ni diferencias fuertes entre tiendas. Buen momento para mantener las compras donde están.',
      monthlySaving: 0,
    });
  }

  const weight = (type: RuleInsight['type']): number => {
    if (type === 'budget') return 0;
    if (type === 'impulse' || type === 'price-up' || type === 'store') return 1;
    if (type === 'category' || type === 'frequent') return 2;
    if (type === 'good') return 3;
    return 4;
  };

  return rules.sort((a, b) => weight(a.type) - weight(b.type) || b.monthlySaving - a.monthlySaving);
}

export function savingsContext(month: string) {
  const budget = monthlyBudget();
  const current = monthSummary(month);
  const previous = monthSummary(shiftMonth(month, -1));
  const months = monthlySeries(4);
  const categories = categoryComparison(month).slice(0, 8);
  const stores = storeTotals(month);
  const small = smallPurchases(month);
  const products = productStats(120)
    .filter((product) => product.times >= 2)
    .slice(0, 25)
    .map((product) => ({
      name: product.name,
      times: product.times,
      lastPrice: product.lastPrice,
      previousPrice: product.prevPrice,
      changePct: product.priceChangePct,
      monthlyQuantity: product.monthlyQty,
      unit: product.unit,
      lastStore: product.lastStore,
      pricesByStore: product.stores.map((entry) => ({ store: entry.store, price: entry.price })),
    }));

  return {
    country: 'México',
    currency: 'MXN',
    month,
    budget,
    spentThisMonth: current.total,
    purchasesThisMonth: current.count,
    spentLastMonth: previous.total,
    months,
    categories,
    stores: stores.map((store) => ({ store: store.store, spent: round2(store.total), purchases: store.count })),
    products,
    smallPurchases: small,
  };
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Package,
  PiggyBank,
  ReceiptText,
  ShoppingBasket,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import {
  axisMoney,
  categoryMeta,
  cn,
  money,
  money2,
  monthLabel,
  monthShort,
  number,
  pct,
} from '../lib/format';
import type { ProductStat } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageLoader,
  SegmentedControl,
} from '../components/ui';

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-white shadow-lift">
      <p className="text-[10px] font-bold uppercase tracking-wide text-white/60">
        {typeof label === 'string' ? monthLabel(label) : ''}
      </p>
      <p className="text-sm font-bold">{money(Number(payload[0].value))}</p>
      {payload[0].payload?.count !== undefined && (
        <p className="text-[10px] text-white/60">{payload[0].payload.count} compras</p>
      )}
    </div>
  );
}

function PriceRow({ product }: { product: ProductStat }) {
  const up = (product.priceChangePct ?? 0) > 0;
  const pctValue = product.priceChangePct ?? 0;
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          up ? 'bg-[#FBE8DF] text-[#A85333]' : 'bg-[#E4F3E9] text-[#2C7A4B]',
        )}
      >
        {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-bold text-ink">{product.name}</p>
        <p className="text-[11px] text-muted">
          {product.prevPrice !== null && product.prevPrice > 0
            ? `${money2(product.prevPrice)} → ${money2(product.lastPrice)}`
            : money2(product.lastPrice)}{' '}
          · {product.lastStore}
        </p>
      </div>
      <span className={cn('shrink-0 text-[12px] font-bold', up ? 'text-clay-500' : 'text-brand-600')}>
        {pct(pctValue)}
      </span>
    </div>
  );
}

export default function Stats() {
  const [months, setMonths] = useState(6);
  const { data, isLoading } = useQuery({
    queryKey: ['stats', months],
    queryFn: () => api.stats(months),
  });

  if (isLoading || !data) return <PageLoader />;

  const average = data.summary.count > 0 ? data.summary.total / Math.max(1, data.series.length) : 0;
  const maxStore = Math.max(1, ...data.stores.map((store) => store.total));
  const maxProduct = Math.max(1, ...data.topProducts.map((product) => product.totalSpent));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Estadísticas</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Patrones de gasto para decidir mejor la próxima compra.
          </p>
        </div>
        <SegmentedControl
          value={String(months)}
          onChange={(value) => setMonths(Number(value))}
          options={[
            { value: '3', label: '3 meses' },
            { value: '6', label: '6 meses' },
            { value: '12', label: '12 meses' },
          ]}
          className="w-full sm:w-auto"
        />
      </div>

      {data.summary.count === 0 ? (
        <Card>
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="Todavía no hay datos para graficar"
            description="En cuanto registres compras verás tendencias, categorías y cambios de precio."
            action={
              <Link to="/compras/nueva">
                <Button>
                  <ReceiptText className="h-4 w-4" /> Registrar compra
                </Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Gasto total</p>
              <p className="mt-1.5 font-display text-[27px] leading-none">{money(data.summary.total)}</p>
              <p className="mt-1.5 text-[11px] text-muted">
                {data.summary.count} compras en {months} meses
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Ticket promedio</p>
              <p className="mt-1.5 font-display text-[27px] leading-none">{money(data.summary.avgTicket)}</p>
              <p className="mt-1.5 text-[11px] text-muted">
                {number(data.summary.itemsPerTicket)} productos por compra
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Productos únicos</p>
              <p className="mt-1.5 font-display text-[27px] leading-none">{data.summary.uniqueProducts}</p>
              <p className="mt-1.5 text-[11px] text-muted">{data.summary.itemsCount} líneas de ticket</p>
            </Card>
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Compras pequeñas</p>
              <p className="mt-1.5 font-display text-[27px] leading-none text-amber-600">
                {money(data.smallPurchases.sum)}
              </p>
              <p className="mt-1.5 text-[11px] text-muted">
                {data.smallPurchases.count} este mes · {Math.round(data.smallPurchases.share)}% del gasto
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex items-start justify-between">
                <div>
                  <p className="text-[13px] font-bold text-ink">Gasto mes a mes</p>
                  <p className="text-[11.5px] text-muted">Línea punteada = promedio del periodo</p>
                </div>
                <Badge tone="brand">{months} meses</Badge>
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series} margin={{ top: 6, right: 4, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#F1E8DB" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(value) => monthShort(String(value))}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#7C7468', fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis
                      tickFormatter={(value) => axisMoney(Number(value))}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#A69B8C', fontSize: 10 }}
                      width={42}
                    />
                    <Tooltip cursor={{ fill: 'rgba(47,107,88,0.06)' }} content={<ChartTooltip />} />
                    <ReferenceLine
                      y={average}
                      stroke="#C2643F"
                      strokeDasharray="5 5"
                      strokeWidth={1.2}
                    />
                    <Bar dataKey="total" radius={[8, 8, 4, 4]} fill="#2F6B58" maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <p className="text-[13px] font-bold text-ink">Por categoría</p>
              <p className="text-[11.5px] text-muted">Todo el periodo</p>
              <div className="mt-4 space-y-3.5">
                {data.categories.slice(0, 7).map((category) => {
                  const meta = categoryMeta(category.category);
                  return (
                    <div key={category.category}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate text-[12px] font-semibold text-ink/85">
                          <span className="text-sm">{meta.emoji}</span>
                          {category.label}
                        </span>
                        <span className="shrink-0 text-[12px] font-bold text-ink">
                          {money(category.total)}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-cream-200">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(2, category.pct)}%`, backgroundColor: meta.dot }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-bold text-ink">Dónde compran más</p>
                  <p className="text-[11.5px] text-muted">Gasto acumulado por tienda</p>
                </div>
                <Store className="h-4 w-4 text-muted" />
              </div>
              <div className="mt-4 space-y-3">
                {data.stores.slice(0, 6).map((store) => (
                  <div key={store.store}>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-semibold text-ink">{store.store}</span>
                      <span className="shrink-0 text-[12px] font-bold text-ink">{money(store.total)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream-200">
                        <div
                          className="h-full rounded-full bg-brand-400"
                          style={{ width: `${Math.max(3, (store.total / maxStore) * 100)}%` }}
                        />
                      </div>
                      <span className="w-14 shrink-0 text-right text-[10.5px] text-muted">
                        {store.count} compras
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-bold text-ink">Productos que más gastan</p>
                  <p className="text-[11.5px] text-muted">Por dinero acumulado</p>
                </div>
                <ShoppingBasket className="h-4 w-4 text-muted" />
              </div>
              <div className="mt-3 space-y-3">
                {data.topProducts.slice(0, 6).map((product) => {
                  const meta = categoryMeta(product.category);
                  return (
                    <div key={product.normalized}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="text-sm">{meta.emoji}</span>
                          <span className="truncate text-[12.5px] font-semibold text-ink">
                            {product.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-[12px] font-bold text-ink">
                          {money(product.totalSpent)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-200">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${Math.max(3, (product.totalSpent / maxProduct) * 100)}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right text-[10.5px] text-muted">
                          {product.times} veces · {money2(product.lastPrice)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-bold text-ink">Precios que subieron</p>
                  <p className="text-[11.5px] text-muted">Comparado con la compra anterior</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-clay-500" />
              </div>
              <div className="mt-1 divide-y divide-line/60">
                {data.priceIncreases.length === 0 && (
                  <p className="py-5 text-center text-[12.5px] text-muted">
                    Ningún producto subió de precio. Buen momento.
                  </p>
                )}
                {data.priceIncreases.map((product) => (
                  <PriceRow key={product.normalized} product={product} />
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-bold text-ink">Precios que bajaron</p>
                  <p className="text-[11.5px] text-muted">Aprovecha para reabastecer</p>
                </div>
                <ArrowDownRight className="h-4 w-4 text-brand-500" />
              </div>
              <div className="mt-1 divide-y divide-line/60">
                {data.priceDrops.length === 0 && (
                  <p className="py-5 text-center text-[12.5px] text-muted">
                    Aún no detectamos bajadas de precio.
                  </p>
                )}
                {data.priceDrops.map((product) => (
                  <PriceRow key={product.normalized} product={product} />
                ))}
              </div>
            </Card>
          </div>

          <Card className="flex flex-wrap items-center gap-3 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FBEDE8] text-clay-500">
              <PiggyBank className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-ink">
                {data.smallPurchases.count} compras de menos de $120 este mes
              </p>
              <p className="text-[11.5px] leading-snug text-muted">
                Suman {money(data.smallPurchases.sum)} ({Math.round(data.smallPurchases.share)}% del
                gasto). Revisa el panel de ahorro para reducirlas.
              </p>
            </div>
            <Link to="/ahorro">
              <Button size="sm" variant="secondary">
                <Package className="h-4 w-4" /> Ver ahorro
              </Button>
            </Link>
          </Card>
        </>
      )}
    </div>
  );
}

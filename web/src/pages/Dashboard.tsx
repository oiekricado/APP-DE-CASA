import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Camera,
  ChefHat,
  Package,
  PencilLine,
  PiggyBank,
  ReceiptText,
  Sparkles,
  Target,
  TriangleAlert,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  CATEGORY_META,
  axisMoney,
  categoryMeta,
  cn,
  currentMonth,
  daysLeftInMonth,
  money,
  monthLabel,
  monthShort,
  pct,
  relativeDate,
} from '../lib/format';
import { Badge, Button, Card, PageLoader, ProgressBar } from '../components/ui';
import MonthSwitcher from '../components/MonthSwitcher';

const quickActions = [
  {
    to: '/compras/nueva?modo=ticket',
    label: 'Escanear ticket',
    hint: 'La IA lo llena',
    icon: Camera,
    bg: 'bg-amber-100',
    text: 'text-amber-600',
  },
  {
    to: '/compras/nueva',
    label: 'Agregar a mano',
    hint: 'Formulario rápido',
    icon: PencilLine,
    bg: 'bg-brand-50',
    text: 'text-brand-600',
  },
  {
    to: '/despensa',
    label: 'Ver despensa',
    hint: 'Lo que ya hay',
    icon: Package,
    bg: 'bg-[#E4EEF9]',
    text: 'text-[#3A6B9E]',
  },
  {
    to: '/recetas',
    label: 'Cocinar algo',
    hint: 'Con lo que tienes',
    icon: ChefHat,
    bg: 'bg-[#FBE6EF]',
    text: 'text-[#A94D75]',
  },
];

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-white shadow-lift">
      <p className="text-[10px] font-bold uppercase tracking-wide text-white/60">
        {typeof label === 'string' ? label : ''}
      </p>
      <p className="text-sm font-bold">{money(Number(payload[0].value))}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', month],
    queryFn: () => api.dashboard(month),
  });

  if (isLoading || !data) return <PageLoader />;

  const change = data.changePct;
  const budgetPct = data.budgetPct ?? 0;
  const budgetTone = budgetPct >= 100 ? 'clay' : budgetPct >= 80 ? 'amber' : 'brand';
  const remaining = Math.max(0, data.budget - data.total);
  const daysLeft = daysLeftInMonth(month);
  const firstName = user?.name.split(' ')[0] ?? '';

  const donutData =
    data.categories.length > 5
      ? [
          ...data.categories.slice(0, 5),
          {
            category: 'otros',
            label: 'Otros',
            total: data.categories.slice(5).reduce((sum, category) => sum + category.total, 0),
            pct: data.categories.slice(5).reduce((sum, category) => sum + category.pct, 0),
          },
        ]
      : data.categories;

  const isEmpty =
    data.count === 0 &&
    data.recent.length === 0 &&
    data.personal.count === 0 &&
    data.services.total === 0 &&
    data.goals.count === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-muted">Nuestro hogar</p>
          <h1 className="mt-0.5 text-[26px] leading-tight text-ink lg:text-[30px]">
            {firstName ? `${firstName}, así va la casa` : 'Así va la casa'}
          </h1>
        </div>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>

      {isEmpty ? (
        <Card className="overflow-hidden">
          <div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
            <div>
              <Badge tone="brand">Empezamos</Badge>
              <h2 className="mt-3 font-display text-[28px] leading-tight">
                La primera compra abre todo lo demás
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Toma una foto del ticket o captura los productos a mano. Con eso armamos estadísticas,
                recetas y consejos de ahorro para los dos.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Link to="/compras/nueva?modo=ticket">
                  <Button className="w-full">
                    <Camera className="h-4 w-4" /> Escanear ticket
                  </Button>
                </Link>
                <Link to="/compras/nueva">
                  <Button variant="secondary" className="w-full">
                    <PencilLine className="h-4 w-4" /> Capturar a mano
                  </Button>
                </Link>
              </div>
            </div>
            <div className="relative flex items-center justify-center rounded-3xl bg-cream-100 p-6">
              <div className="absolute inset-0 grain rounded-3xl opacity-30" />
              <div className="relative w-full max-w-[210px] rotate-2 rounded-2xl bg-white p-4 shadow-soft">
                <div className="flex items-center justify-between border-b border-dashed border-line pb-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Súper</p>
                  <ReceiptText className="h-4 w-4 text-brand-500" />
                </div>
                <div className="mt-3 space-y-2">
                  {[
                    ['Leche', '$24'],
                    ['Aguacate', '$38'],
                    ['Pollo', '$96'],
                    ['Jitomate', '$21'],
                  ].map(([name, price]) => (
                    <div key={name} className="flex justify-between text-[11.5px]">
                      <span className="text-muted">{name}</span>
                      <span className="font-bold text-ink">{price}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-between border-t border-dashed border-line pt-2 text-xs">
                  <span className="font-bold">Total</span>
                  <span className="font-display text-base font-semibold">$179</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <section className="grid gap-4 lg:grid-cols-3">
            <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 p-5 text-cream-100 shadow-soft sm:p-6 lg:col-span-2">
              <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" />
              <div className="pointer-events-none absolute -bottom-24 right-24 h-44 w-44 rounded-full bg-amber-400/10" />
              <div className="grain pointer-events-none absolute inset-0 opacity-20" />

              <div className="relative">
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-cream-200/70">
                    Gasto de {monthLabel(month)}
                  </p>
                  {change !== null && data.previousTotal > 0 && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold',
                        change <= 0 ? 'bg-[#2C7A4B]/30 text-[#B7EBC9]' : 'bg-white/15 text-amber-300',
                      )}
                    >
                      {change <= 0 ? (
                        <ArrowDownRight className="h-3 w-3" />
                      ) : (
                        <ArrowUpRight className="h-3 w-3" />
                      )}
                      {Math.abs(Math.round(change))}%
                    </span>
                  )}
                  {change !== null && data.previousTotal > 0 && (
                    <span className="text-[10px] font-medium text-cream-200/50">
                      {data.changePartial ? 'vs mismos días' : 'vs mes pasado'}
                    </span>
                  )}
                </div>

                <p className="mt-2 font-display text-[42px] leading-none tracking-tight sm:text-[50px]">
                  {money(data.total)}
                </p>
                <p className="mt-2 text-[12.5px] text-cream-200/70">
                  {data.count} {data.count === 1 ? 'compra' : 'compras'} · ticket promedio{' '}
                  {money(data.avgTicket)}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-cream-200/60">
                      Despensa
                    </p>
                    <p className="mt-0.5 text-[17px] font-bold">
                      {data.pantry.items}{' '}
                      <span className="text-[11px] font-medium text-cream-200/70">productos</span>
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-cream-200/60">
                      Valor estimado
                    </p>
                    <p className="mt-0.5 text-[17px] font-bold">{money(data.pantry.value)}</p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link to="/compras/nueva?modo=ticket">
                    <Button size="sm" variant="amber">
                      <Camera className="h-4 w-4" /> Escanear ticket
                    </Button>
                  </Link>
                  <Link to="/compras/nueva">
                    <Button
                      size="sm"
                      className="border border-white/20 bg-white/10 text-white hover:bg-white/20"
                      variant="ghost"
                    >
                      <PencilLine className="h-4 w-4" /> Agregar a mano
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            <Card className="flex flex-col p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-ink">Presupuesto</p>
                <PiggyBank className="h-4 w-4 text-muted" />
              </div>

              {data.budget > 0 ? (
                <>
                  <div className="mt-4 flex items-end justify-between">
                    <p className="font-display text-[30px] leading-none">{money(remaining)}</p>
                    <span className="pb-1 text-[11.5px] text-muted">te quedan</span>
                  </div>
                  <ProgressBar value={data.total} max={data.budget} tone={budgetTone} className="mt-3" />
                  <p className="mt-2 text-[12px] font-medium text-muted">
                    {money(data.total)} de {money(data.budget)} ·{' '}
                    <span
                      className={cn(
                        'font-bold',
                        budgetPct >= 100 ? 'text-clay-600' : budgetPct >= 80 ? 'text-amber-600' : 'text-brand-600',
                      )}
                    >
                      {Math.round(budgetPct)}%
                    </span>
                  </p>
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-cream-50 px-3 py-2.5">
                    <span className="text-[11.5px] font-semibold text-muted">
                      {daysLeft > 0 ? `Quedan ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}` : 'Mes cerrado'}
                    </span>
                    {daysLeft > 0 && remaining > 0 && (
                      <span className="text-[11.5px] font-bold text-ink">
                        {money(remaining / daysLeft)} / día
                      </span>
                    )}
                  </div>
                  {data.categories.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-line/60 pt-3">
                      {data.categories.slice(0, 2).map((category) => (
                        <div key={category.category} className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium text-muted">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: categoryMeta(category.category).dot }}
                            />
                            <span className="truncate">{category.label}</span>
                          </span>
                          <span className="shrink-0 text-[11.5px] font-bold text-ink">
                            {money(category.total)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {budgetPct >= 80 && (
                    <p className="mt-3 rounded-xl bg-amber-100/70 px-3 py-2 text-[11.5px] font-semibold leading-snug text-amber-600">
                      {budgetPct >= 100
                        ? 'Ya rebasaron el presupuesto. Revisen el panel de ahorro.'
                        : 'Van justos. Quedan pocos días: prioricen despensa.'}
                    </p>
                  )}
                  <Link
                    to="/ahorro"
                    className="mt-auto flex items-center gap-1 pt-4 text-[12.5px] font-bold text-brand-600"
                  >
                    Cómo ahorrar <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              ) : (
                <div className="flex flex-1 flex-col justify-center py-3">
                  <p className="text-sm leading-relaxed text-muted">
                    Aún no definen un presupuesto mensual. Poner uno los ayuda a saber cuánto les queda.
                  </p>
                  <Link to="/ajustes" className="mt-3">
                    <Button size="sm" variant="soft" className="w-full">
                      Definir presupuesto
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </section>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className="card group flex items-center gap-3 p-3.5 transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <span
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl',
                      action.bg,
                      action.text,
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.1} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-ink">{action.label}</p>
                    <p className="truncate text-[11px] text-muted">{action.hint}</p>
                  </div>
                </Link>
              );
            })}
          </section>

          {data.pantry.lowStock > 0 && (
            <Link
              to="/despensa"
              className="flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-100/60 px-4 py-3 transition hover:bg-amber-100"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-amber-600">
                <TriangleAlert className="h-[18px] w-[18px]" />
              </span>
              <p className="flex-1 text-[13px] font-semibold leading-snug text-amber-600">
                Hay {data.pantry.lowStock}{' '}
                {data.pantry.lowStock === 1 ? 'producto' : 'productos'} por acabarse en la despensa.
              </p>
              <ArrowRight className="h-4 w-4 text-amber-600" />
            </Link>
          )}

          <section className="grid gap-3 sm:grid-cols-3">
            <Link
              to="/personal"
              className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E4EEF9] text-[#3A6B9E]">
                <Wallet className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Personal</p>
                <p className="mt-0.5 text-[15px] font-bold text-ink">{money(data.personal.total)}</p>
                <p className="truncate text-[10.5px] text-muted">
                  {data.personal.count === 0
                    ? 'Sin gastos este mes'
                    : `${data.personal.count} gastos · ${data.personal.byUser
                        .map((user) => `${user.name.split(' ')[0]} ${money(user.total)}`)
                        .join(' · ')}`}
                </p>
              </div>
            </Link>

            <Link
              to="/servicios"
              className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
                <Zap className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Servicios</p>
                <p className="mt-0.5 text-[15px] font-bold text-ink">{money(data.services.pending)}</p>
                <p className="truncate text-[10.5px] text-muted">
                  {data.services.pendingCount === 0
                    ? 'Todo pagado este mes'
                    : `${data.services.pendingCount} pendientes${
                        data.services.overdueCount > 0
                          ? ` · ${data.services.overdueCount} vencidos`
                          : ''
                      }`}
                </p>
              </div>
            </Link>

            <Link
              to="/metas"
              className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Target className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Metas</p>
                {data.goals.next ? (
                  <>
                    <p className="mt-0.5 truncate text-[14px] font-bold text-ink">
                      {data.goals.next.emoji} {data.goals.next.name}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <ProgressBar
                        value={data.goals.next.savedAmount}
                        max={data.goals.next.targetAmount}
                        tone="amber"
                        className="h-1.5"
                      />
                      <span className="shrink-0 text-[10px] font-bold text-brand-600">
                        {Math.round(data.goals.next.progressPct)}%
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-0.5 text-[14px] font-bold text-ink">Crea una meta</p>
                    <p className="text-[10.5px] text-muted">Viaje, colchón, lo que quieran</p>
                  </>
                )}
              </div>
            </Link>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-bold text-ink">Gasto de los últimos meses</p>
                  <p className="text-[11.5px] text-muted">Toca una barra para ver el mes</p>
                </div>
                <Link to="/estadisticas" className="text-[12px] font-bold text-brand-600">
                  Ver más
                </Link>
              </div>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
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
                      width={44}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(47,107,88,0.06)', radius: 10 }}
                      content={<ChartTooltip />}
                    />
                    <Bar dataKey="total" radius={[8, 8, 4, 4]} maxBarSize={34}>
                      {data.series.map((entry) => (
                        <Cell
                          key={entry.month}
                          fill={entry.month === month ? '#2F6B58' : '#BFDCCE'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <p className="text-[13px] font-bold text-ink">¿En qué se fue?</p>
              {donutData.length > 0 ? (
                <>
                  <div className="relative mx-auto mt-2 h-[150px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="total"
                          nameKey="label"
                          innerRadius={44}
                          outerRadius={66}
                          paddingAngle={2}
                          strokeWidth={0}
                        >
                          {donutData.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={categoryMeta(entry.category).dot}
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Total</p>
                      <p className="text-base font-bold text-ink">{money(data.total)}</p>
                    </div>
                  </div>
                  <div className="mt-2 space-y-2">
                    {donutData.slice(0, 4).map((category) => {
                      const meta = categoryMeta(category.category);
                      return (
                        <div key={category.category} className="flex items-center gap-2 text-[12px]">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.dot }}
                          />
                          <span className="flex-1 truncate font-medium text-ink/80">{category.label}</span>
                          <span className="font-bold text-ink">{money(category.total)}</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p className="mt-6 text-sm text-muted">Agrega productos para ver el desglose.</p>
              )}
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-ink">Top del mes</p>
                <Sparkles className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-3 space-y-3">
                {data.products.length === 0 && (
                  <p className="py-4 text-sm text-muted">Este mes aún no hay productos registrados.</p>
                )}
                {data.products.map((product) => {
                  const meta = CATEGORY_META[product.category] ?? CATEGORY_META.otros;
                  return (
                    <div key={product.normalized} className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base',
                          meta.bg,
                        )}
                      >
                        {meta.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold text-ink">{product.name}</p>
                        <p className="text-[11px] text-muted">
                          {product.times} {product.times === 1 ? 'compra' : 'compras'} ·{' '}
                          {money(product.lastPrice)}/{product.unit}
                        </p>
                      </div>
                      {product.priceChangePct !== null && product.priceChangePct !== 0 && (
                        <span
                          className={cn(
                            'shrink-0 text-[11px] font-bold',
                            product.priceChangePct > 0 ? 'text-clay-500' : 'text-brand-600',
                          )}
                        >
                          {pct(product.priceChangePct)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-ink">Últimas compras</p>
                <Link to="/compras" className="text-[12px] font-bold text-brand-600">
                  Ver todas
                </Link>
              </div>
              <div className="mt-2 divide-y divide-line/60">
                {data.recent.map((purchase) => (
                  <Link
                    key={purchase.id}
                    to="/compras"
                    className="flex items-center gap-3 py-3 transition hover:opacity-80"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-brand-600">
                      {purchase.source === 'ticket' ? (
                        <ReceiptText className="h-[18px] w-[18px]" />
                      ) : (
                        <PencilLine className="h-[18px] w-[18px]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-ink">{purchase.store}</p>
                      <p className="text-[11px] text-muted">
                        {relativeDate(purchase.purchasedAt)} · {purchase.itemsCount}{' '}
                        {purchase.itemsCount === 1 ? 'producto' : 'productos'} · {purchase.userName}
                      </p>
                    </div>
                    <p className="shrink-0 text-[13.5px] font-bold text-ink">{money(purchase.total)}</p>
                  </Link>
                ))}
                {data.recent.length === 0 && (
                  <p className="py-6 text-center text-sm text-muted">Sin compras todavía.</p>
                )}
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

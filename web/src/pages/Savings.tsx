import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
  Loader2,
  PiggyBank,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { categoryMeta, cn, currentMonth, money } from '../lib/format';
import type { RuleInsight } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageLoader,
  ProgressBar,
  useToast,
} from '../components/ui';
import MonthSwitcher from '../components/MonthSwitcher';
import { Link } from 'react-router-dom';

const ruleIcons: Record<string, typeof TrendingUp> = {
  'price-up': TrendingUp,
  store: Store,
  frequent: RefreshCw,
  impulse: ShoppingBasket,
  category: TrendingUp,
  budget: Wallet,
  good: CheckCircle2,
  empty: Info,
};

function ScoreRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  const color = score >= 75 ? '#93C3AF' : score >= 50 ? '#F0B85A' : '#E3AE92';
  return (
    <div className="relative h-[92px] w-[92px]">
      <svg viewBox="0 0 90 90" className="h-full w-full -rotate-90">
        <circle cx="45" cy="45" r={radius} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="8" />
        <circle
          cx="45"
          cy="45"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[26px] leading-none text-white">{score}</span>
        <span className="text-[9px] font-bold uppercase tracking-wide text-cream-200/60">salud</span>
      </div>
    </div>
  );
}

function RuleCard({ rule }: { rule: RuleInsight }) {
  const Icon = ruleIcons[rule.type] ?? Info;
  const tone =
    rule.tone === 'warn'
      ? { icon: 'bg-[#FBEDE8] text-[#B4472C]', ring: 'border-[#E8B7A6]' }
      : rule.tone === 'good'
        ? { icon: 'bg-[#E4F3E9] text-[#2C7A4B]', ring: 'border-[#C3E2CF]' }
        : { icon: 'bg-cream-100 text-muted', ring: 'border-line' };

  return (
    <Card className={cn('p-4', tone.ring)}>
      <div className="flex items-start gap-3">
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', tone.icon)}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-[13.5px] font-bold leading-snug text-ink">{rule.title}</p>
            {rule.monthlySaving > 0 && (
              <Badge tone="good" className="shrink-0">
                ~{money(rule.monthlySaving)}/mes
              </Badge>
            )}
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{rule.detail}</p>
        </div>
      </div>
    </Card>
  );
}

export default function Savings() {
  const [month, setMonth] = useState(currentMonth());
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['insights', month],
    queryFn: () => api.insights(month),
  });
  const dashboard = useQuery({
    queryKey: ['dashboard', month],
    queryFn: () => api.dashboard(month),
  });

  const generate = useMutation({
    mutationFn: () => api.generateInsights(month),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['insights', month] });
      toast('Análisis de ahorro listo');
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'No pudimos generar el análisis.', 'error');
    },
  });

  if (isLoading || !data) return <PageLoader />;

  const ai = data.ai;
  const aiSaving = ai?.recommendations.reduce((sum, item) => sum + item.monthlySaving, 0) ?? 0;
  const budget = dashboard.data?.budget ?? 0;
  const spent = dashboard.data?.total ?? 0;
  const comparison = (dashboard.data?.categoryComparison ?? [])
    .filter((category) => category.current > 0 || category.previous > 0)
    .slice(0, 6);
  const maxComparison = Math.max(1, ...comparison.flatMap((category) => [category.current, category.previous]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Ahorro</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Dónde se está yendo el dinero y cómo gastar mejor.
          </p>
        </div>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 p-5 text-cream-100 shadow-soft sm:p-6">
        <div className="grain pointer-events-none absolute inset-0 opacity-20" />
        <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-cream-200/70">
              <PiggyBank className="h-3.5 w-3.5" /> Ahorro potencial
            </p>
            <p className="mt-2 font-display text-[40px] leading-none sm:text-[46px]">
              {money(data.potentialSaving)}
              <span className="ml-1 text-sm font-sans font-semibold text-cream-200/60">/mes</span>
            </p>
            <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-cream-200/70">
              Si aplican las recomendaciones detectadas en sus compras. Sin cambiar todo, solo lo que más
              pesa.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone="amber">{data.rules.length} hallazgos</Badge>
              {budget > 0 && (
                <Badge tone="neutral" className="bg-white/10 text-cream-100">
                  {Math.round((spent / budget) * 100)}% del presupuesto
                </Badge>
              )}
            </div>
          </div>

          {ai ? (
            <div className="flex items-center gap-4">
              <ScoreRing score={ai.score} />
              <div className="hidden sm:block">
                <p className="text-[11px] font-bold uppercase tracking-wide text-cream-200/60">
                  Ahorro sugerido por IA
                </p>
                <p className="text-xl font-bold text-white">{money(aiSaving)}/mes</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] font-bold uppercase tracking-wide text-cream-200/60">Presupuesto</p>
              {budget > 0 ? (
                <>
                  <p className="mt-0.5 text-xl font-bold text-white">
                    {money(Math.max(0, budget - spent))}
                    <span className="ml-1 text-[11px] font-medium text-cream-200/60">disponible</span>
                  </p>
                  <div className="mt-2 w-32">
                    <ProgressBar value={spent} max={budget} tone={spent > budget ? 'clay' : 'amber'} />
                  </div>
                </>
              ) : (
                <Link to="/ajustes" className="mt-1 inline-block text-[12px] font-bold text-amber-400 underline">
                  Definir presupuesto
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
                <Sparkles className="h-4 w-4 text-amber-500" /> Análisis con IA
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Consejos concretos con base en sus tickets reales.
              </p>
            </div>
            {data.aiEnabled && (
              <Button
                size="sm"
                variant={ai ? 'secondary' : 'primary'}
                onClick={() => generate.mutate()}
                loading={generate.isPending}
              >
                {ai ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerar
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" /> Analizar
                  </>
                )}
              </Button>
            )}
          </div>

          {generate.isPending ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
              <p className="mt-3 text-[13px] font-bold text-ink">Analizando sus compras…</p>
              <p className="mt-1 text-[11.5px] text-muted">Puede tardar entre 10 y 30 segundos</p>
            </div>
          ) : ai ? (
            <div className="mt-4">
              <p className="rounded-2xl bg-brand-50 px-4 py-3 text-[13px] leading-relaxed text-brand-700">
                {ai.summary}
              </p>
              <div className="mt-4 space-y-3">
                {ai.recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-600">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-[12.5px] font-bold text-ink">{recommendation.title}</p>
                        {recommendation.monthlySaving > 0 && (
                          <span className="shrink-0 text-[11px] font-bold text-brand-600">
                            +{money(recommendation.monthlySaving)}/mes
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{recommendation.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
              {ai.createdAt && (
                <p className="mt-4 text-[10.5px] text-muted/70">
                  Actualizado{' '}
                  {new Intl.DateTimeFormat('es-MX', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(ai.createdAt))}
                </p>
              )}
            </div>
          ) : (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title={data.aiEnabled ? 'Falta el análisis personalizado' : 'IA no configurada'}
              description={
                data.aiEnabled
                  ? 'Genera un diagnóstico con recomendaciones concretas para este mes.'
                  : 'Agrega AI_API_KEY en el servidor para recibir consejos personalizados. Las tarjetas de abajo ya funcionan con reglas automáticas.'
              }
              className="py-6"
              action={
                data.aiEnabled ? (
                  <Button size="sm" onClick={() => generate.mutate()}>
                    <Sparkles className="h-3.5 w-3.5" /> Generar análisis
                  </Button>
                ) : (
                  <Link to="/ajustes">
                    <Button size="sm" variant="secondary">
                      Ver ajustes
                    </Button>
                  </Link>
                )
              }
            />
          )}
        </Card>

        <Card className="p-5">
          <p className="text-[13px] font-bold text-ink">Comparado con el mes pasado</p>
          <p className="text-[11.5px] text-muted">Categorías que más cambiaron</p>
          <div className="mt-4 space-y-3.5">
            {comparison.length === 0 && (
              <p className="py-6 text-center text-[12.5px] text-muted">
                Sin datos suficientes todavía.
              </p>
            )}
            {comparison.map((category) => {
              const meta = categoryMeta(category.category);
              const diff = category.current - category.previous;
              const change = category.previous > 0 ? (diff / category.previous) * 100 : null;
              return (
                <div key={category.category}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-ink/85">
                      <span>{meta.emoji}</span>
                      <span className="truncate">{category.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-[11.5px] font-bold">
                      {money(category.current)}
                      {change !== null && (
                        <span
                          className={cn(
                            'flex items-center gap-0.5 text-[10.5px]',
                            diff > 0 ? 'text-clay-500' : 'text-brand-600',
                          )}
                        >
                          {diff > 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" />
                          )}
                          {Math.abs(Math.round(change))}%
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-200">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(2, (category.previous / maxComparison) * 100)}%`,
                          backgroundColor: '#D9CFC0',
                        }}
                      />
                    </div>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-200">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(2, (category.current / maxComparison) * 100)}%`,
                          backgroundColor: meta.dot,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {comparison.length > 0 && (
            <div className="mt-4 flex items-center gap-3 text-[10px] font-semibold text-muted">
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-4 rounded-full bg-[#D9CFC0]" /> Mes pasado
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-4 rounded-full bg-brand-500" /> Este mes
              </span>
            </div>
          )}
        </Card>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[13px] font-bold text-ink">Hallazgos automáticos</h2>
          <span className="text-[11px] text-muted">Se actualizan con cada compra</span>
        </div>
        {data.rules.length === 0 ? (
          <Card>
            <EmptyState
              icon={<PiggyBank className="h-6 w-6" />}
              title="Aún no hay hallazgos"
              description="Con dos o tres compras registradas empezamos a detectar precios y patrones."
            />
          </Card>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.rules.map((rule) => (
              <RuleCard key={rule.id} rule={rule} />
            ))}
          </div>
        )}
      </div>

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cream-100 text-muted">
          <Info className="h-5 w-5" />
        </span>
        <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-muted">
          Las estimaciones de ahorro son aproximadas: comparan precios y cantidades de sus propios
          tickets, no prometen resultados exactos.
        </p>
        <Link to="/estadisticas" className="shrink-0 text-[12px] font-bold text-brand-600">
          Ver estadísticas
        </Link>
      </Card>
    </div>
  );
}

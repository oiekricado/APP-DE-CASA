import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Check,
  Info,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  GOAL_EMOJIS,
  cn,
  dateLong,
  dateLongYear,
  dateMonthYear,
  feasibilityMeta,
  goalStatusMeta,
  money,
  monthLabel,
  todayISO,
} from '../lib/format';
import type {
  GoalContribution,
  GoalDetailData,
  GoalPlan,
  GoalProgress,
  GoalPayload,
} from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageLoader,
  ProgressBar,
  Textarea,
  useToast,
} from '../components/ui';

function plusMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day));
  return date.toISOString().slice(0, 10);
}

function GoalFormModal({
  goal,
  onClose,
  onCreated,
}: {
  goal: GoalProgress | null;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const [name, setName] = useState(goal?.name ?? '');
  const [emoji, setEmoji] = useState(goal?.emoji ?? '✈️');
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.targetAmount) : '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? plusMonths(todayISO(), 12));
  const [initialAmount, setInitialAmount] = useState('');
  const [notes, setNotes] = useState(goal?.notes ?? '');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const parsedTarget = Number(targetAmount.replace(',', '.')) || 0;
  const parsedInitial = Number(initialAmount.replace(',', '.')) || 0;

  const save = useMutation({
    mutationFn: () => {
      const payload: GoalPayload = {
        name: name.trim(),
        emoji,
        targetAmount: parsedTarget,
        targetDate,
        notes: notes.trim(),
      };
      return goal
        ? api.updateGoal(goal.id, payload)
        : api.createGoal({ ...payload, initialAmount: parsedInitial > 0 ? parsedInitial : undefined });
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['goal'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast(goal ? 'Meta actualizada' : 'Meta creada');
      onClose();
      if (!goal && response.goal) {
        onCreated?.(response.goal.id);
      }
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar la meta.'),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteGoal(goal!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['goal'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast('Meta eliminada');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos eliminar la meta.'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={goal ? 'Editar meta' : 'Nueva meta de ahorro'}
      description="Un viaje, un colchón, un depa… lo que quieran lograr juntos."
      footer={
        <div className="flex items-center justify-between gap-2 pb-1">
          {goal ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-[#B4472C] hover:bg-[#FBEDE8]"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" /> Eliminar
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              size="sm"
              loading={save.isPending}
              onClick={() => {
                if (!name.trim()) {
                  setError('Ponle nombre a la meta.');
                  return;
                }
                if (!(parsedTarget > 0)) {
                  setError('La meta debe ser mayor a cero.');
                  return;
                }
                setError('');
                save.mutate();
              }}
            >
              Guardar
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {confirmDelete && (
          <div className="rounded-2xl border border-[#E8B7A6] bg-[#FBEDE8] p-3.5">
            <p className="text-[13px] font-bold text-[#A85333]">
              ¿Eliminar la meta y todos sus aportes?
            </p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                Sí, eliminar
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        )}

        <div>
          <p className="label">Un emoji para identificarla</p>
          <div className="flex flex-wrap gap-1.5">
            {GOAL_EMOJIS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setEmoji(option)}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-xl border text-lg transition',
                  emoji === option
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-line bg-white hover:border-brand-200',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <Field label="Nombre de la meta">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Viaje a Japón"
            autoFocus
            className="bg-white"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="¿Cuánto necesitan?">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted">
                $
              </span>
              <Input
                inputMode="decimal"
                value={targetAmount}
                onChange={(event) => setTargetAmount(event.target.value)}
                placeholder="60000"
                className="bg-white pl-7"
              />
            </div>
          </Field>
          <Field label="¿Para cuándo?">
            <Input
              type="date"
              value={targetDate}
              min={todayISO()}
              onChange={(event) => setTargetDate(event.target.value)}
              className="bg-white"
            />
          </Field>
        </div>

        {!goal && (
          <Field label="Ya tienen ahorrado (opcional)">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted">
                $
              </span>
              <Input
                inputMode="decimal"
                value={initialAmount}
                onChange={(event) => setInitialAmount(event.target.value)}
                placeholder="0"
                className="bg-white pl-7"
              />
            </div>
          </Field>
        )}

        <Field label="Notas (opcional)">
          <Textarea
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ej. dos semanas en primavera, con vuelos incluidos"
            className="bg-white"
          />
        </Field>

        {error && (
          <p className="rounded-xl bg-[#FBEDE8] px-3 py-2 text-[12.5px] font-semibold text-[#A85333]">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

function ContributeModal({ goal, onClose }: { goal: GoalProgress; onClose: () => void }) {
  const [amount, setAmount] = useState(String(goal.monthlyNeeded > 0 ? Math.round(goal.monthlyNeeded) : ''));
  const [contributedAt, setContributedAt] = useState(todayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();
  const parsed = Number(amount.replace(',', '.')) || 0;

  const save = useMutation({
    mutationFn: () =>
      api.addContribution(goal.id, {
        amount: parsed,
        contributedAt,
        note: note.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['goal', goal.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast('Aporte guardado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar el aporte.'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={`Aportar a ${goal.name}`}
      description={`Faltan ${money(goal.remaining)} · ${goal.monthsLeft} ${goal.monthsLeft === 1 ? 'mes' : 'meses'} para la meta`}
      footer={
        <div className="flex justify-end gap-2 pb-1">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            size="sm"
            loading={save.isPending}
            onClick={() => {
              if (!(parsed > 0)) {
                setError('Escribe un monto mayor a cero.');
                return;
              }
              setError('');
              save.mutate();
            }}
          >
            Guardar aporte
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="rounded-3xl bg-cream-50 px-5 py-4">
          <label className="text-[11px] font-bold uppercase tracking-wide text-muted">Monto</label>
          <div className="mt-1 flex items-center gap-1">
            <span className="font-display text-3xl text-muted">$</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              autoFocus
              className="w-full bg-transparent font-display text-[38px] leading-none text-ink outline-none"
              aria-label="Monto"
            />
            <span className="pb-1 text-xs font-bold text-muted">MXN</span>
          </div>
        </div>
        <Field label="Fecha">
          <Input
            type="date"
            value={contributedAt}
            max={todayISO()}
            onChange={(event) => setContributedAt(event.target.value)}
            className="bg-white"
          />
        </Field>
        <Field label="Nota (opcional)">
          <Input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ej. quincena, venta de algo, regalo"
            className="bg-white"
          />
        </Field>
        {error && (
          <p className="rounded-xl bg-[#FBEDE8] px-3 py-2 text-[12.5px] font-semibold text-[#A85333]">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

function PlanView({ plan, goal }: { plan: GoalPlan; goal: GoalProgress }) {
  const feasibility = feasibilityMeta(plan.feasibility);
  const covers = plan.identifiedSavings >= plan.monthlyNeeded;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-brand-50 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', feasibility.bg, feasibility.text)}>
            {feasibility.label}
          </span>
          <span className="text-[11px] font-semibold text-brand-700">
            Necesitan {money(plan.monthlyNeeded)}/mes · {money(plan.weeklyNeeded)}/semana
          </span>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-brand-800/90">{plan.summary}</p>
      </div>

      <div
        className={cn(
          'flex items-center gap-2.5 rounded-2xl px-3.5 py-3',
          covers ? 'bg-[#E4F3E9] text-[#2C7A4B]' : 'bg-amber-100 text-amber-700',
        )}
      >
        {covers ? <Check className="h-4 w-4 shrink-0" /> : <Info className="h-4 w-4 shrink-0" />}
        <p className="text-[12px] font-semibold leading-snug">
          {covers
            ? `Con los ajustes propuestos cubren lo necesario: ${money(plan.identifiedSavings)}/mes de ahorro identificado.`
            : `Los ajustes cubren ${money(plan.identifiedSavings)}/mes. Para llegar sin cambiar la fecha, faltan ${money(Math.max(0, plan.monthlyNeeded - plan.identifiedSavings))}/mes (ingresos extra o mover la meta).`}
        </p>
      </div>

      {plan.cuts.length > 0 && (
        <div>
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
            <TrendingDown className="h-4 w-4 text-brand-500" /> Dónde recortar
          </p>
          <div className="mt-2 divide-y divide-line/60">
            {plan.cuts.map((cut) => (
              <div key={cut.category} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-bold text-ink">{cut.category}</p>
                  <p className="text-[12px] font-bold text-brand-600">-{money(cut.saving)}/mes</p>
                </div>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {money(cut.currentMonthly)} → {money(cut.suggestedMonthly)} al mes
                </p>
                {cut.tip && <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{cut.tip}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {plan.actions.length > 0 && (
        <div>
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-ink">
            <Sparkles className="h-4 w-4 text-amber-500" /> Acciones concretas
          </p>
          <div className="mt-2 space-y-2">
            {plan.actions.map((action, index) => (
              <div key={`${action.title}-${index}`} className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10.5px] font-bold text-amber-600">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <p className="text-[12.5px] font-bold text-ink">{action.title}</p>
                    {action.saving > 0 && (
                      <span className="text-[11px] font-bold text-brand-600">
                        +{money(action.saving)}/mes
                      </span>
                    )}
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-muted">{action.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {plan.milestones.length > 0 && (
        <div>
          <p className="text-[12px] font-bold text-ink">Camino sugerido</p>
          <div className="scrollbar-none mt-2 flex gap-2 overflow-x-auto">
            {plan.milestones.map((milestone) => (
              <div key={milestone.month} className="min-w-[104px] rounded-2xl bg-cream-50 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted">
                  {monthLabel(milestone.month)}
                </p>
                <p className="mt-0.5 text-[13px] font-bold text-ink">{money(milestone.cumulative)}</p>
                <p className="text-[10px] text-muted">acumulado</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10.5px] text-muted">
            Meta total: {money(goal.targetAmount)} · Ahorro sugerido por la IA, ajústalo a su ritmo.
          </p>
        </div>
      )}

      {plan.createdAt && (
        <p className="text-[10.5px] text-muted/70">
          Plan generado{' '}
          {new Intl.DateTimeFormat('es-MX', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date(plan.createdAt))}
        </p>
      )}
    </div>
  );
}

function GoalDetailModal({
  goalId,
  onClose,
  onEdit,
  onContribute,
}: {
  goalId: string;
  onClose: () => void;
  onEdit: (goal: GoalProgress) => void;
  onContribute: (goal: GoalProgress) => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ['goal', goalId],
    queryFn: () => api.goal(goalId),
  });

  const generatePlan = useMutation({
    mutationFn: () => api.generateGoalPlan(goalId),
    onSuccess: (response) => {
      queryClient.setQueryData<GoalDetailData>(['goal', goalId], (old) =>
        old ? { ...old, plan: response.plan } : old,
      );
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      toast('Plan de ahorro listo');
    },
    onError: (err) =>
      toast(err instanceof ApiError ? err.message : 'No pudimos generar el plan.', 'error'),
  });

  const removeContribution = useMutation({
    mutationFn: (contributionId: string) => api.deleteContribution(goalId, contributionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goal', goalId] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast('Aporte eliminado');
    },
    onError: (err) =>
      toast(err instanceof ApiError ? err.message : 'No pudimos eliminar el aporte.', 'error'),
  });

  if (isLoading || !data) {
    return (
      <Modal open onClose={onClose} title="Meta de ahorro">
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
        </div>
      </Modal>
    );
  }

  const { goal, contributions, plan } = data;
  const status = goalStatusMeta(goal.status);

  return (
    <Modal
      open
      onClose={onClose}
      title={`${goal.emoji} ${goal.name}`}
      description={`${dateLongYear(goal.targetDate)} · ${goal.monthsLeft > 0 ? `${goal.monthsLeft} meses` : 'fecha pasada'}`}
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(goal)}
            className="text-muted"
          >
            <Pencil className="h-4 w-4" /> Editar meta
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cerrar
            </Button>
            <Button size="sm" onClick={() => onContribute(goal)}>
              <Plus className="h-4 w-4" /> Aportar
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="rounded-3xl bg-cream-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Ahorrado</p>
              <p className="mt-0.5 font-display text-[30px] leading-none">{money(goal.savedAmount)}</p>
            </div>
            <div className="text-right">
              <Badge tone={status.tone}>{status.label}</Badge>
              <p className="mt-1 text-[11.5px] text-muted">de {money(goal.targetAmount)}</p>
            </div>
          </div>
          <ProgressBar value={goal.savedAmount} max={goal.targetAmount} className="mt-3" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
            <span className="font-bold text-brand-600">{Math.round(goal.progressPct)}% logrado</span>
            <span className="text-muted">Faltan {money(goal.remaining)}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Al mes</p>
              <p className="mt-0.5 text-[14px] font-bold text-ink">{money(goal.monthlyNeeded)}</p>
            </div>
            <div className="rounded-2xl bg-white px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">A la semana</p>
              <p className="mt-0.5 text-[14px] font-bold text-ink">{money(goal.weeklyNeeded)}</p>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-bold text-ink">Aportes</p>
            <span className="text-[11px] text-muted">{contributions.length} registrados</span>
          </div>
          {contributions.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-cream-50 px-3 py-3 text-[12px] text-muted">
              Aún no hay aportes. Abran una cuenta o aparten su primer monto.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-line/60">
              {contributions.map((contribution: GoalContribution) => (
                <div key={contribution.id} className="flex items-center gap-2.5 py-2.5">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: contribution.userColor ?? '#2F6B58' }}
                  >
                    {(contribution.userName ?? '?').charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-bold text-ink">
                      {money(contribution.amount)}
                      {contribution.note && <span className="font-medium text-muted"> · {contribution.note}</span>}
                    </p>
                    <p className="text-[10.5px] text-muted">
                      {dateLong(contribution.contributedAt)} · {contribution.userName ?? 'Casa'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (window.confirm('¿Eliminar este aporte?')) {
                        removeContribution.mutate(contribution.id);
                      }
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-muted/60 transition hover:bg-[#FBEDE8] hover:text-[#B4472C]"
                    aria-label="Eliminar aporte"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-line/60 pt-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
                <Sparkles className="h-4 w-4 text-amber-500" /> Plan para llegar
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                Analiza compras, gastos personales y servicios.
              </p>
            </div>
            {data.aiEnabled && goal.status !== 'achieved' && (
              <Button
                size="sm"
                variant={plan ? 'secondary' : 'primary'}
                loading={generatePlan.isPending}
                onClick={() => generatePlan.mutate()}
              >
                {generatePlan.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analizando…
                  </>
                ) : plan ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerar
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" /> Generar plan
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="mt-3">
            {generatePlan.isPending ? (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-cream-50 py-10 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
                <p className="mt-2 text-[12.5px] font-bold text-ink">Buscando cómo llegar a la meta…</p>
                <p className="mt-0.5 text-[11px] text-muted">Revisando sus tickets, gastos y servicios</p>
              </div>
            ) : plan ? (
              <PlanView plan={plan} goal={goal} />
            ) : (
              <div className="rounded-2xl bg-cream-50 px-4 py-5 text-center">
                <PiggyBank className="mx-auto h-8 w-8 text-muted/60" />
                <p className="mt-2 text-[12.5px] font-bold text-ink">
                  {goal.status === 'achieved'
                    ? '¡Meta lograda! No hace falta plan.'
                    : 'Todavía no hay un plan para esta meta'}
                </p>
                <p className="mx-auto mt-1 max-w-xs text-[11.5px] leading-relaxed text-muted">
                  {data.aiEnabled
                    ? 'Genera un plan con recortes concretos y acciones basadas en sus gastos reales.'
                    : 'Agrega AI_API_KEY en el servidor para generar el plan personalizado.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function Goals() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GoalProgress | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [contributing, setContributing] = useState<GoalProgress | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ['goals'], queryFn: api.goals });

  if (isLoading || !data) return <PageLoader />;

  const summary = data.summary;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Metas de ahorro</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Un viaje, un colchón o lo que sueñen. La IA les dice cómo llegar.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="shrink-0">
          <Plus className="h-4 w-4" /> Nueva meta
        </Button>
      </div>

      {data.goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target className="h-6 w-6" />}
            title="Todavía no tienen una meta"
            description="Creen una meta con monto y fecha. La IA analizará sus gastos y les dirá qué ajustar para llegar a tiempo."
            action={
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" /> Crear primera meta
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 p-5 text-cream-100 shadow-soft sm:p-6">
            <div className="grain pointer-events-none absolute inset-0 opacity-20" />
            <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" />
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-cream-200/70">
                  Ahorrado para sus metas
                </p>
                <p className="mt-2 font-display text-[38px] leading-none sm:text-[44px]">
                  {money(summary.totalSaved)}
                  <span className="ml-1 text-sm font-sans font-semibold text-cream-200/60">
                    de {money(summary.totalTarget)}
                  </span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge tone="amber">{summary.activeCount} en curso</Badge>
                  <Badge tone="neutral" className="bg-white/10 text-cream-100">
                    {money(summary.monthlyNeeded)}/mes necesario
                  </Badge>
                </div>
              </div>
              <div className="w-full max-w-[220px]">
                <ProgressBar
                  value={summary.totalSaved}
                  max={summary.totalTarget}
                  tone="amber"
                  className="mt-3"
                />
                <p className="mt-1.5 text-right text-[11px] text-cream-200/60">
                  {summary.totalTarget > 0
                    ? Math.round((summary.totalSaved / summary.totalTarget) * 100)
                    : 0}
                  % del total
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {data.goals.map((goal) => {
              const status = goalStatusMeta(goal.status);
              return (
                <Card
                  key={goal.id}
                  className="flex flex-col p-5"
                  as="article"
                >
                  <div
                    onClick={() => setDetailId(goal.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') setDetailId(goal.id);
                    }}
                    className="cursor-pointer outline-none transition hover:opacity-90"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream-100 text-2xl">
                        {goal.emoji}
                      </span>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                    <h2 className="mt-3 font-display text-[22px] leading-tight text-ink">{goal.name}</h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {dateMonthYear(goal.targetDate)}
                      {goal.monthsLeft > 0 && ` · ${goal.monthsLeft} meses`}
                    </p>

                    <div className="mt-3 flex items-end justify-between gap-2">
                      <p className="font-display text-[22px] leading-none text-ink">
                        {money(goal.savedAmount)}
                        <span className="ml-1 text-[11px] font-sans font-medium text-muted">
                          de {money(goal.targetAmount)}
                        </span>
                      </p>
                      <span className="text-[11px] font-bold text-brand-600">
                        {Math.round(goal.progressPct)}%
                      </span>
                    </div>
                    <ProgressBar
                      value={goal.savedAmount}
                      max={goal.targetAmount}
                      tone={goal.status === 'achieved' ? 'brand' : 'amber'}
                      className="mt-2"
                    />
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                      <span>Faltan {money(goal.remaining)}</span>
                      {goal.status !== 'achieved' && (
                        <span className="font-semibold text-ink">{money(goal.monthlyNeeded)}/mes</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {goal.status !== 'achieved' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setContributing(goal)}
                      >
                        <Plus className="h-4 w-4" /> Aportar
                      </Button>
                    ) : (
                      <span className="flex items-center justify-center text-[11.5px] font-bold text-brand-600">
                        <Check className="mr-1 h-4 w-4" /> Lograda
                      </span>
                    )}
                    <Button size="sm" onClick={() => setDetailId(goal.id)}>
                      <Sparkles className="h-4 w-4" /> Ver plan
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E4EEF9] text-[#3A6B9E]">
          <PiggyBank className="h-5 w-5" />
        </span>
        <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-muted">
          Los aportes son manuales: cuéntenlos cuando realmente aparten el dinero. El plan de la IA se
          basa en compras, gastos personales y servicios registrados.
        </p>
      </Card>

      {formOpen && (
        <GoalFormModal
          goal={null}
          onClose={() => setFormOpen(false)}
          onCreated={(id) => setDetailId(id)}
        />
      )}
      {editing && <GoalFormModal goal={editing} onClose={() => setEditing(null)} />}
      {detailId && (
        <GoalDetailModal
          goalId={detailId}
          onClose={() => setDetailId(null)}
          onEdit={(goal) => {
            setDetailId(null);
            setEditing(goal);
          }}
          onContribute={(goal) => setContributing(goal)}
        />
      )}
      {contributing && (
        <ContributeModal goal={contributing} onClose={() => setContributing(null)} />
      )}
    </div>
  );
}

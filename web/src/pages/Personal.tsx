import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  CalendarDays,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { api, ApiError } from '../lib/api';
import {
  PAYMENT_OPTIONS,
  PERSONAL_CATEGORY_META,
  cn,
  currentMonth,
  money,
  monthShort,
  normalizePaymentMethod,
  personalCategoryMeta,
  relativeDate,
  todayISO,
} from '../lib/format';
import type {
  PersonalData,
  PersonalExpense,
  PersonalPayload,
  ReceiptDraft,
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
  Select,
  Textarea,
  useToast,
} from '../components/ui';
import MonthSwitcher from '../components/MonthSwitcher';
import ReceiptScanner from '../components/ReceiptScanner';

const PERSONAL_KEYS = Object.keys(PERSONAL_CATEGORY_META);

interface ExpenseDraft {
  description: string;
  amount: string;
  category: string;
  spentAt: string;
  paymentMethod: string;
  notes: string;
  imageDataUrl?: string;
}

function guessPersonalCategory(receipt: ReceiptDraft): string {
  const text = [receipt.store, ...receipt.items.map((item) => `${item.name} ${item.category}`)]
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/(farmacia|medicina|doctor|dentista|clinica|salud)/.test(text)) return 'salud';
  if (/(restaurant|restaurante|cafe|cafeteria|pizza|tacos|burger|sushi|bar|comida|antojito)/.test(text))
    return 'comida-fuera';
  if (/(netflix|spotify|steam|suscrip|streaming|membresia|plan mensual)/.test(text))
    return 'suscripciones';
  if (/(uber|didi|taxi|gasolina|combustible|estacionamiento|peaje)/.test(text)) return 'transporte';
  if (/(cine|juego|hobby|concierto|boleto|entrada)/.test(text)) return 'hobbies';
  if (/(ropa|zara|h&m|calzado|tenis|playera|pantal|vestido)/.test(text)) return 'ropa';
  if (/(regalo|flor|ramo)/.test(text)) return 'regalos';
  if (/(mascota|perro|gato|croquet|veterinari)/.test(text)) return 'mascotas';
  return 'otros';
}

function buildDraftFromReceipt(receipt: ReceiptDraft, image: string): ExpenseDraft {
  const names = receipt.items.map((item) => item.name);
  const store =
    receipt.store && receipt.store !== 'Ticket' ? receipt.store : names[0] ?? 'Gasto con ticket';
  return {
    description: store,
    amount: receipt.total > 0 ? receipt.total.toFixed(2) : '',
    category: guessPersonalCategory(receipt),
    spentAt: receipt.purchasedAt || todayISO(),
    paymentMethod: normalizePaymentMethod(receipt.paymentMethod),
    notes: names.length
      ? `Ticket · ${names.length} ${names.length === 1 ? 'producto' : 'productos'}: ${names.slice(0, 5).join(', ')}`
      : '',
    imageDataUrl: image,
  };
}

function ExpenseModal({
  expense,
  draft,
  onClose,
}: {
  expense: PersonalExpense | null;
  draft?: ExpenseDraft | null;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(
    expense ? expense.amount.toFixed(2) : draft?.amount ?? '',
  );
  const [description, setDescription] = useState(
    expense?.description ?? draft?.description ?? '',
  );
  const [category, setCategory] = useState(expense?.category ?? draft?.category ?? 'otros');
  const [spentAt, setSpentAt] = useState(expense?.spentAt ?? draft?.spentAt ?? todayISO());
  const [paymentMethod, setPaymentMethod] = useState(
    expense?.paymentMethod ?? draft?.paymentMethod ?? 'efectivo',
  );
  const [notes, setNotes] = useState(expense?.notes ?? draft?.notes ?? '');
  const imageSrc = draft?.imageDataUrl ?? expense?.imageUrl ?? null;
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const parsedAmount = Number(amount.replace(',', '.').replace(/[^\d.]/g, ''));

  const save = useMutation({
    mutationFn: () => {
      const payload: PersonalPayload = {
        description: description.trim(),
        amount: parsedAmount,
        category,
        spentAt,
        paymentMethod,
        notes: notes.trim(),
        ...(draft?.imageDataUrl ? { imageDataUrl: draft.imageDataUrl } : {}),
      };
      return expense ? api.updatePersonal(expense.id, payload) : api.createPersonal(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personal'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast(expense ? 'Gasto actualizado' : 'Gasto registrado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar el gasto.'),
  });

  const remove = useMutation({
    mutationFn: () => api.deletePersonal(expense!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personal'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast('Gasto eliminado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos eliminar el gasto.'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={expense ? 'Editar gasto personal' : 'Nuevo gasto personal'}
      description="Solo para ustedes: no entra en la despensa ni en las compras del súper."
      footer={
        <div className="flex items-center justify-between gap-2 pb-1">
          {expense ? (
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
                if (!description.trim()) {
                  setError('Describe el gasto.');
                  return;
                }
                if (!(parsedAmount > 0)) {
                  setError('Escribe un monto mayor a cero.');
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
            <p className="text-[13px] font-bold text-[#A85333]">¿Eliminar este gasto?</p>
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

        {draft && (
          <div className="flex items-start gap-2 rounded-2xl bg-brand-50 px-3.5 py-3">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <p className="text-[12px] font-semibold leading-relaxed text-brand-700">
              Ticket leído con IA. Revisa el monto, la fecha y elige la categoría correcta antes de
              guardar.
            </p>
          </div>
        )}

        {imageSrc && (
          <div className="overflow-hidden rounded-2xl border border-line bg-cream-100">
            <img src={imageSrc} alt="Ticket del gasto" className="max-h-44 w-full object-contain" />
          </div>
        )}

        <div className="rounded-3xl bg-cream-50 px-5 py-4">
          <label className="text-[11px] font-bold uppercase tracking-wide text-muted">Monto</label>
          <div className="mt-1 flex items-center gap-1">
            <span className="font-display text-3xl text-muted">$</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0"
              autoFocus
              className="w-full bg-transparent font-display text-[42px] leading-none text-ink outline-none placeholder:text-muted/30"
              aria-label="Monto"
            />
            <span className="pb-1 text-xs font-bold text-muted">MXN</span>
          </div>
        </div>

        <Field label="¿En qué fue?">
          <Input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ej. Café con Sam, Uber, playera"
            maxLength={140}
            className="bg-white"
          />
        </Field>

        <div>
          <p className="label">Categoría</p>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {PERSONAL_KEYS.map((key) => {
              const meta = personalCategoryMeta(key);
              const active = category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2.5 text-[10.5px] font-bold transition',
                    active
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-line bg-white text-muted hover:border-brand-200',
                  )}
                >
                  <span className="text-base">{meta.emoji}</span>
                  <span className="text-center leading-tight">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha">
            <Input
              type="date"
              value={spentAt}
              max={todayISO()}
              onChange={(event) => setSpentAt(event.target.value)}
              className="bg-white"
            />
          </Field>
          <Field label="Forma de pago">
            <Select
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
              className="bg-white capitalize"
            >
              {PAYMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Notas (opcional)">
          <Textarea
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Algo que quieras recordar"
            maxLength={500}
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

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-white shadow-lift">
      <p className="text-[10px] font-bold uppercase tracking-wide text-white/60">{label}</p>
      <p className="text-sm font-bold">{money(Number(payload[0].value))}</p>
    </div>
  );
}

export default function Personal() {
  const [month, setMonth] = useState(currentMonth());
  const [userFilter, setUserFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PersonalExpense | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: api.settings,
    staleTime: 120_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['personal', month, userFilter],
    queryFn: () => api.personal({ month, userId: userFilter || undefined }),
  });

  const filteredExpenses = useMemo(() => {
    const list = data?.expenses ?? [];
    const term = search.trim().toLowerCase();
    return term ? list.filter((item) => item.description.toLowerCase().includes(term)) : list;
  }, [data, search]);

  const groups = useMemo(() => {
    const map = new Map<string, PersonalExpense[]>();
    for (const expense of filteredExpenses) {
      const list = map.get(expense.spentAt) ?? [];
      list.push(expense);
      map.set(expense.spentAt, list);
    }
    return [...map.entries()];
  }, [filteredExpenses]);

  if (isLoading || !data) return <PageLoader />;

  const summary = data.summary;
  const change = summary.changePct;
  const filteredTotal = filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const maxUserTotal = Math.max(1, ...summary.byUser.map((user) => user.total));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Gastos personales</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Lo que cada uno gasta por su cuenta, fuera del súper y la casa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setScanOpen(true)} className="shrink-0">
            <Camera className="h-4 w-4" /> Escanear ticket
          </Button>
          <Button onClick={() => setModalOpen(true)} className="shrink-0">
            <Plus className="h-4 w-4" /> Nuevo gasto
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonthSwitcher month={month} onChange={setMonth} />
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar gasto"
            className="h-10 w-[190px] bg-white pl-9 text-[13px]"
          />
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <Card className="p-5 sm:col-span-1">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Total del mes</p>
          <p className="mt-1.5 font-display text-[34px] leading-none">{money(summary.total)}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[11.5px] text-muted">
              {summary.count} {summary.count === 1 ? 'gasto' : 'gastos'}
            </span>
            {change !== null && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold',
                  change <= 0 ? 'bg-[#E4F3E9] text-[#2C7A4B]' : 'bg-[#FBEDE8] text-[#A85333]',
                )}
              >
                {change <= 0 ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                {Math.abs(Math.round(change))}% {month === currentMonth() ? 'vs mismos días' : 'vs mes pasado'}
              </span>
            )}
          </div>
        </Card>

        <Card className="p-5 sm:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-bold text-ink">Por persona</p>
            <User className="h-4 w-4 text-muted" />
          </div>
          <div className="mt-3 space-y-3">
            {summary.byUser.length === 0 && (
              <p className="py-3 text-sm text-muted">Todavía no hay gastos este mes.</p>
            )}
            {summary.byUser.map((user) => (
              <button
                key={user.userId}
                onClick={() => setUserFilter(userFilter === user.userId ? '' : user.userId)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-cream-50',
                  userFilter === user.userId && 'bg-cream-50',
                )}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: user.color }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-bold text-ink">{user.name}</span>
                    <span className="shrink-0 text-[12.5px] font-bold text-ink">{money(user.total)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-200">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(3, (user.total / maxUserTotal) * 100)}%`,
                        backgroundColor: user.color,
                      }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
          {userFilter && (
            <button
              onClick={() => setUserFilter('')}
              className="mt-3 text-[11px] font-bold text-brand-600"
            >
              Quitar filtro
            </button>
          )}
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-[13px] font-bold text-ink">Los últimos 6 meses</p>
          <div className="mt-3 h-[150px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.series} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="month"
                  tickFormatter={(value) => monthShort(String(value))}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#7C7468', fontSize: 10, fontWeight: 600 }}
                />
                <Tooltip cursor={{ fill: 'rgba(47,107,88,0.06)' }} content={<ChartTooltip />} />
                <Bar dataKey="total" radius={[6, 6, 2, 2]} maxBarSize={26}>
                  {summary.series.map((entry) => (
                    <Cell key={entry.month} fill={entry.month === month ? '#2F6B58' : '#BFDCCE'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <p className="text-[13px] font-bold text-ink">En qué se va</p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {summary.byCategory.length === 0 && (
              <p className="py-4 text-sm text-muted">Sin categorías todavía.</p>
            )}
            {summary.byCategory.map((category) => {
              const meta = personalCategoryMeta(category.category);
              return (
                <div key={category.category}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-ink/85">
                      <span>{meta.emoji}</span>
                      <span className="truncate">{category.label}</span>
                    </span>
                    <span className="shrink-0 text-[11.5px] font-bold text-ink">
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
      </section>

      <div className="flex items-center justify-between px-1">
        <p className="text-[12px] font-bold text-muted">
          {userFilter ? `Viendo a ${data.users.find((user) => user.id === userFilter)?.name ?? ''}` : 'Todos los gastos'}
        </p>
        {filteredExpenses.length > 0 && (
          <p className="text-[12px] font-bold text-ink">{money(filteredTotal)}</p>
        )}
      </div>

      {filteredExpenses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wallet className="h-6 w-6" />}
            title={search ? 'No encontramos ese gasto' : 'Sin gastos personales este mes'}
            description={
              search
                ? 'Prueba con otra palabra.'
                : 'Registra lo que cada uno gasta por su cuenta: café, transporte, ropa, suscripciones.'
            }
            action={
              !search ? (
                <Button onClick={() => setModalOpen(true)}>
                  <Plus className="h-4 w-4" /> Registrar gasto
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map(([date, list]) => (
            <section key={date}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-muted">
                  <CalendarDays className="h-3.5 w-3.5" /> {relativeDate(date)}
                </p>
                <p className="text-[11px] font-medium text-muted">
                  {money(list.reduce((sum, expense) => sum + expense.amount, 0))}
                </p>
              </div>
              <div className="space-y-2">
                {list.map((expense) => {
                  const meta = personalCategoryMeta(expense.category);
                  return (
                    <button
                      key={expense.id}
                      onClick={() => setEditing(expense)}
                      className="card flex w-full items-center gap-3 p-3.5 text-left transition hover:border-brand-200 hover:shadow-lift"
                    >
                      <span
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg',
                          meta.bg,
                        )}
                      >
                        {meta.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold text-ink">{expense.description}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                          {expense.categoryLabel}
                          {expense.imageUrl && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-cream-100 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">
                              <ReceiptText className="h-2.5 w-2.5" /> ticket
                            </span>
                          )}
                          <span className="text-line">•</span>
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: expense.userColor }}
                            />
                            {expense.userName}
                          </span>
                        </p>
                      </div>
                      <p className="shrink-0 text-[14px] font-bold text-ink">{money(expense.amount)}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E4EEF9] text-[#3A6B9E]">
          <User className="h-5 w-5" />
        </span>
        <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-muted">
          Los gastos personales no se mezclan con la despensa ni con las compras del hogar, pero sí
          cuentan para el plan de ahorro de sus metas.
        </p>
        <Badge tone="brand">MXN</Badge>
      </Card>

      {scanOpen && (
        <Modal
          open
          onClose={() => setScanOpen(false)}
          title="Escanear ticket"
          description="La IA lee la tienda, la fecha y el total. Luego lo revisas antes de guardar."
          wide
        >
          <ReceiptScanner
            bare
            showHeader={false}
            aiEnabled={settingsQuery.data ? settingsQuery.data.aiEnabled : true}
            onResult={(receipt, image) => {
              setScanOpen(false);
              setDraft(buildDraftFromReceipt(receipt, image));
            }}
            onManual={() => {
              setScanOpen(false);
              setModalOpen(true);
            }}
            manualLabel="Capturar a mano"
          />
        </Modal>
      )}
      {modalOpen && <ExpenseModal expense={null} onClose={() => setModalOpen(false)} />}
      {draft && (
        <ExpenseModal expense={null} draft={draft} onClose={() => setDraft(null)} />
      )}
      {editing && <ExpenseModal expense={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

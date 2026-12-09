import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  Check,
  CircleDollarSign,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Trash2,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  SERVICE_CATEGORY_META,
  cn,
  currentMonth,
  dateLong,
  dateShort,
  money,
  monthLabel,
  monthShort,
  serviceCategoryMeta,
  todayISO,
} from '../lib/format';
import type { ServiceItem, ServicePayload } from '../lib/types';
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

const SERVICE_KEYS = Object.keys(SERVICE_CATEGORY_META);

function ServiceFormModal({
  service,
  onClose,
}: {
  service: ServiceItem | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(service?.name ?? '');
  const [category, setCategory] = useState(service?.category ?? 'luz');
  const [provider, setProvider] = useState(service?.provider ?? '');
  const [expectedAmount, setExpectedAmount] = useState(
    service ? String(service.expectedAmount) : '',
  );
  const [dueDay, setDueDay] = useState(String(service?.dueDay ?? 1));
  const [notes, setNotes] = useState(service?.notes ?? '');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const save = useMutation({
    mutationFn: () => {
      const payload: ServicePayload = {
        name: name.trim(),
        category,
        provider: provider.trim(),
        expectedAmount: Number(expectedAmount.replace(',', '.')) || 0,
        dueDay: Number(dueDay) || 1,
        notes: notes.trim(),
      };
      return service ? api.updateService(service.id, payload) : api.createService(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast(service ? 'Servicio actualizado' : 'Servicio agregado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar el servicio.'),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteService(service!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast('Servicio eliminado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos eliminarlo.'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={service ? 'Editar servicio' : 'Nuevo servicio'}
      description="Agua, luz, internet y todo lo que llega cada mes."
      footer={
        <div className="flex items-center justify-between gap-2 pb-1">
          {service ? (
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
                  setError('Ponle nombre al servicio.');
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
      <div className="space-y-3">
        {confirmDelete && (
          <div className="rounded-2xl border border-[#E8B7A6] bg-[#FBEDE8] p-3.5">
            <p className="text-[13px] font-bold text-[#A85333]">
              ¿Eliminar este servicio y su historial de pagos?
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

        <Field label="Nombre">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Luz CFE, Internet, Agua"
            autoFocus
            className="bg-white"
          />
        </Field>

        <div>
          <p className="label">Categoría</p>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {SERVICE_KEYS.map((key) => {
              const meta = serviceCategoryMeta(key);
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
          <Field label="Monto estimado">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted">
                $
              </span>
              <Input
                inputMode="decimal"
                value={expectedAmount}
                onChange={(event) => setExpectedAmount(event.target.value)}
                placeholder="0.00"
                className="bg-white pl-7"
              />
            </div>
          </Field>
          <Field label="Día de pago">
            <Input
              type="number"
              min={1}
              max={31}
              value={dueDay}
              onChange={(event) => setDueDay(event.target.value)}
              className="bg-white"
            />
          </Field>
        </div>

        <Field label="Proveedor (opcional)">
          <Input
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            placeholder="Ej. CFE, Telmex, SAPAS"
            className="bg-white"
          />
        </Field>

        <Field label="Notas (opcional)">
          <Textarea
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Número de cuenta, referencias, etc."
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

function PayModal({
  service,
  month,
  onClose,
}: {
  service: ServiceItem;
  month: string;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(String(service.amount));
  const [paidAt, setPaidAt] = useState(service.paidAt ?? todayISO());
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();
  const parsedAmount = Number(amount.replace(',', '.')) || 0;

  const pay = useMutation({
    mutationFn: () =>
      api.payService(service.id, {
        period: month,
        amount: parsedAmount,
        paidAt,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast(service.paidAt ? 'Pago actualizado' : 'Servicio marcado como pagado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos registrar el pago.'),
  });

  const unpay = useMutation({
    mutationFn: () => api.unpayService(service.id, month),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast('Servicio marcado como pendiente');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos actualizar el pago.'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={service.paidAt ? 'Editar pago' : 'Registrar pago'}
      description={`${service.name} · ${monthLabel(month)}`}
      footer={
        <div className="flex items-center justify-between gap-2 pb-1">
          {service.paidAt ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => unpay.mutate()}
              loading={unpay.isPending}
              className="text-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Marcar pendiente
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
              loading={pay.isPending}
              onClick={() => {
                if (!(parsedAmount > 0)) {
                  setError('El monto debe ser mayor a cero.');
                  return;
                }
                pay.mutate();
              }}
            >
              <Check className="h-4 w-4" /> {service.paidAt ? 'Guardar' : 'Marcar pagado'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-2xl bg-cream-50 p-4">
          <span className="text-2xl">{serviceCategoryMeta(service.category).emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink">{service.name}</p>
            <p className="text-[11.5px] text-muted">
              Vence {dateLong(service.dueDate)}
              {service.provider ? ` · ${service.provider}` : ''}
            </p>
          </div>
        </div>

        <Field label="Monto pagado">
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-muted">
              $
            </span>
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              autoFocus
              className="bg-white pl-9 text-xl font-bold"
            />
          </div>
        </Field>

        <Field label="Fecha de pago">
          <Input
            type="date"
            value={paidAt}
            max={todayISO()}
            onChange={(event) => setPaidAt(event.target.value)}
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

export default function Services() {
  const [month, setMonth] = useState(currentMonth());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [paying, setPaying] = useState<ServiceItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['services', month],
    queryFn: () => api.services(month),
  });

  const { pending, paid } = useMemo(() => {
    const list = data?.services ?? [];
    return {
      pending: [...list]
        .filter((service) => !service.paidAt)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      paid: list.filter((service) => service.paidAt),
    };
  }, [data]);

  if (isLoading || !data) return <PageLoader />;

  const statusBadge = (service: ServiceItem) => {
    if (service.status === 'pagado') return <Badge tone="good">Pagado</Badge>;
    if (service.status === 'vencido') return <Badge tone="warn">Vencido</Badge>;
    return <Badge tone="amber">Pendiente</Badge>;
  };

  const ServiceRow = ({ service }: { service: ServiceItem }) => {
    const meta = serviceCategoryMeta(service.category);
    return (
      <div className="flex items-center gap-3 px-3.5 py-3.5">
        <span
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg',
            meta.bg,
          )}
        >
          {meta.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[13.5px] font-bold text-ink">{service.name}</p>
            {statusBadge(service)}
          </div>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {service.provider ? `${service.provider} · ` : ''}
            {service.paidAt
              ? `Pagado el ${dateLong(service.paidAt)}`
              : `Vence ${dateLong(service.dueDate)}`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[14px] font-bold text-ink">{money(service.amount)}</p>
          <button
            onClick={() => setPaying(service)}
            className="mt-0.5 text-[11px] font-bold text-brand-600 hover:underline"
          >
            {service.paidAt ? 'Editar pago' : 'Pagar'}
          </button>
        </div>
        <button
          onClick={() => setEditing(service)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted/70 transition hover:bg-cream-100 hover:text-ink"
          aria-label={`Editar ${service.name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Servicios</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Agua, luz, internet y todo lo que llega cada mes.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="shrink-0">
          <Plus className="h-4 w-4" /> Agregar servicio
        </Button>
      </div>

      <MonthSwitcher month={month} onChange={setMonth} />

      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Total del mes</p>
          <p className="mt-1.5 font-display text-[27px] leading-none">{money(data.totals.total)}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted">
            <ReceiptText className="h-3 w-3" /> {data.services.length} servicios
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Pagado</p>
          <p className="mt-1.5 font-display text-[27px] leading-none text-brand-600">
            {money(data.totals.paid)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            {data.totals.pendingCount === 0 ? 'Todo al día' : `${data.totals.pendingCount} por pagar`}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Pendiente</p>
          <p className="mt-1.5 font-display text-[27px] leading-none text-amber-600">
            {money(data.totals.pending)}
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted">
            <CalendarClock className="h-3 w-3" />
            {data.totals.overdueCount > 0
              ? `${data.totals.overdueCount} vencido${data.totals.overdueCount === 1 ? '' : 's'}`
              : data.next
                ? `Próximo ${dateShort(data.next.dueDate)}`
                : 'Sin pendientes'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Vencidos</p>
          <p className="mt-1.5 font-display text-[27px] leading-none text-clay-500">
            {data.totals.overdueCount}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            {data.totals.overdueAmount > 0 ? money(data.totals.overdueAmount) : 'Nada vencido'}
          </p>
        </Card>
      </section>

      {data.next && (
        <button
          onClick={() => setPaying(data.next)}
          className="flex w-full items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-100/60 px-4 py-3 text-left transition hover:bg-amber-100"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-amber-600">
            {data.next.status === 'vencido' ? (
              <TriangleAlert className="h-[18px] w-[18px]" />
            ) : (
              <Zap className="h-[18px] w-[18px]" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold text-amber-700">
              {data.next.status === 'vencido' ? 'Vencido: ' : 'Próximo pago: '}
              {data.next.name}
            </p>
            <p className="text-[11px] font-medium text-amber-700/80">
              {dateLong(data.next.dueDate)} · {money(data.next.amount)}
            </p>
          </div>
          <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-[11.5px] font-bold text-amber-700">
            Pagar
          </span>
        </button>
      )}

      {data.services.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Zap className="h-6 w-6" />}
            title="Aún no hay servicios registrados"
            description="Agrega luz, agua, internet o la renta para saber cuánto sale la casa cada mes y no olvidar vencimientos."
            action={
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" /> Agregar servicio
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {pending.length > 0 && (
            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-[12px] font-bold text-muted">Por pagar</p>
                <p className="text-[11px] font-medium text-muted">{money(data.totals.pending)}</p>
              </div>
              <div className="card divide-y divide-line/60 overflow-hidden">
                {pending.map((service) => (
                  <ServiceRow key={service.id} service={service} />
                ))}
              </div>
            </section>
          )}

          {paid.length > 0 && (
            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-[12px] font-bold text-muted">Pagados este mes</p>
                <p className="text-[11px] font-medium text-muted">{money(data.totals.paid)}</p>
              </div>
              <div className="card divide-y divide-line/60 overflow-hidden">
                {paid.map((service) => (
                  <ServiceRow key={service.id} service={service} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {data.history.some((item) => item.total > 0) && (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-bold text-ink">Últimos 6 meses</p>
              <p className="text-[11.5px] text-muted">Pagos registrados de servicios</p>
            </div>
            <CircleDollarSign className="h-4 w-4 text-muted" />
          </div>
          <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto">
            {data.history.map((item) => (
              <div
                key={item.period}
                className={cn(
                  'min-w-[88px] flex-1 rounded-2xl px-3 py-2.5',
                  item.period === month ? 'bg-brand-500 text-white' : 'bg-cream-50 text-ink',
                )}
              >
                <p
                  className={cn(
                    'text-[10px] font-bold uppercase tracking-wide',
                    item.period === month ? 'text-white/60' : 'text-muted',
                  )}
                >
                  {monthShort(item.period)}
                </p>
                <p className="mt-0.5 text-[13px] font-bold">{money(item.total)}</p>
                <p
                  className={cn(
                    'text-[10px]',
                    item.period === month ? 'text-white/70' : 'text-muted',
                  )}
                >
                  {money(item.paid)} pagado
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Check className="h-5 w-5" />
        </span>
        <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-muted">
          El monto estimado se usa hasta que registras el pago real. Puedes ajustar el monto cada mes
          desde <strong className="text-ink">Pagar</strong>.
        </p>
      </Card>

      {formOpen && <ServiceFormModal service={null} onClose={() => setFormOpen(false)} />}
      {editing && <ServiceFormModal service={editing} onClose={() => setEditing(null)} />}
      {paying && (
        <PayModal service={paying} month={month} onClose={() => setPaying(null)} />
      )}
    </div>
  );
}

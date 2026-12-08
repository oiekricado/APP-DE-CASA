import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Camera,
  ChevronRight,
  CreditCard,
  ImageIcon,
  PencilLine,
  Plus,
  ReceiptText,
  Search,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  PAYMENT_OPTIONS,
  categoryMeta,
  cn,
  currentMonth,
  dateLong,
  money,
  money2,
  monthLabel,
  relativeDate,
  todayISO,
  number,
} from '../lib/format';
import type { Purchase } from '../lib/types';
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

function useDebounced(value: string, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function PurchaseDetail({
  purchase,
  onClose,
  onUpdated,
}: {
  purchase: Purchase;
  onClose: () => void;
  onUpdated: (purchase: Purchase) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [store, setStore] = useState(purchase.store);
  const [date, setDate] = useState(purchase.purchasedAt);
  const [payment, setPayment] = useState(purchase.paymentMethod);
  const [notes, setNotes] = useState(purchase.notes);
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    setStore(purchase.store);
    setDate(purchase.purchasedAt);
    setPayment(purchase.paymentMethod);
    setNotes(purchase.notes);
    setEditing(false);
    setConfirmDelete(false);
    setError('');
  }, [purchase]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.updatePurchase(purchase.id, {
        store: store.trim() || 'Sin tienda',
        purchasedAt: date,
        paymentMethod: payment,
        notes: notes.trim(),
      }),
    onSuccess: (response) => {
      queryClient.invalidateQueries();
      onUpdated(response.purchase);
      setEditing(false);
      toast('Compra actualizada');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar los cambios.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deletePurchase(purchase.id),
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast('Compra eliminada y despensa ajustada');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos eliminar la compra.'),
  });

  const total = purchase.items.reduce((sum, item) => sum + item.total, 0);

  return (
    <Modal
      open
      onClose={onClose}
      title={purchase.store}
      description={`${relativeDate(purchase.purchasedAt)} · ${purchase.itemsCount} ${
        purchase.itemsCount === 1 ? 'producto' : 'productos'
      }`}
      wide
      footer={
        <div className="flex items-center justify-between gap-3 pb-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmDelete(true)}
            className="text-[#B4472C] hover:bg-[#FBEDE8]"
          >
            <Trash2 className="h-4 w-4" /> Eliminar
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cerrar
            </Button>
            {!editing ? (
              <Button size="sm" onClick={() => setEditing(true)}>
                <PencilLine className="h-4 w-4" /> Editar datos
              </Button>
            ) : (
              <Button size="sm" loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                Guardar
              </Button>
            )}
          </div>
        </div>
      }
    >
      {confirmDelete && (
        <div className="mb-4 rounded-2xl border border-[#E8B7A6] bg-[#FBEDE8] p-4">
          <p className="text-sm font-bold text-[#A85333]">¿Eliminar esta compra?</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#A85333]/90">
            También se restarán sus productos de la despensa. Esta acción no se puede deshacer.
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              Sí, eliminar
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {purchase.imageUrl && (
        <a
          href={purchase.imageUrl}
          target="_blank"
          rel="noreferrer"
          className="group relative mb-4 block overflow-hidden rounded-2xl border border-line bg-cream-100"
        >
          <img
            src={purchase.imageUrl}
            alt="Ticket de compra"
            className="max-h-60 w-full object-contain transition group-hover:opacity-90"
          />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-ink/70 px-2 py-1 text-[10.5px] font-bold text-white">
            <ImageIcon className="h-3 w-3" /> Ver completo
          </span>
        </a>
      )}

      {editing ? (
        <div className="mb-5 grid gap-3 rounded-2xl bg-cream-50 p-4 sm:grid-cols-2">
          <Field label="Tienda">
            <Input value={store} onChange={(event) => setStore(event.target.value)} className="bg-white" />
          </Field>
          <Field label="Fecha">
            <Input
              type="date"
              value={date}
              max={todayISO()}
              onChange={(event) => setDate(event.target.value)}
              className="bg-white"
            />
          </Field>
          <Field label="Forma de pago">
            <Select
              value={payment}
              onChange={(event) => setPayment(event.target.value)}
              className="bg-white capitalize"
            >
              {PAYMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notas" className="sm:col-span-2">
            <Textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="bg-white"
            />
          </Field>
        </div>
      ) : (
        <div className="mb-5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-cream-50 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-muted">
              <CalendarDays className="h-3.5 w-3.5" /> Fecha
            </p>
            <p className="mt-1 text-[13px] font-bold text-ink first-letter:uppercase">{dateLong(purchase.purchasedAt)}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-muted">
              <CreditCard className="h-3.5 w-3.5" /> Pago
            </p>
            <p className="mt-1 text-[13px] font-bold capitalize text-ink">{purchase.paymentMethod}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-muted">
              <User className="h-3.5 w-3.5" /> Registró
            </p>
            <p className="mt-1 text-[13px] font-bold text-ink">{purchase.userName ?? '—'}</p>
          </div>
          <div className="rounded-2xl bg-cream-50 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-muted">
              <ReceiptText className="h-3.5 w-3.5" /> Origen
            </p>
            <p className="mt-1 text-[13px] font-bold text-ink">
              {purchase.source === 'ticket' ? 'Foto con IA' : 'A mano'}
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-bold text-ink">Productos</h3>
        <span className="text-[11.5px] font-medium text-muted">
          {purchase.items.length} capturados
        </span>
      </div>

      <div className="mt-2 divide-y divide-line/60">
        {purchase.items.map((item) => {
          const meta = categoryMeta(item.category);
          return (
            <div key={item.id} className="flex items-center gap-3 py-2.5">
              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm', meta.bg)}>
                {meta.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-bold text-ink">{item.name}</p>
                <p className="text-[11px] text-muted">
                  {number(item.quantity)} {item.unit} · {money2(item.unitPrice)} c/u
                </p>
              </div>
              <p className="text-[12.5px] font-bold text-ink">{money2(item.total)}</p>
            </div>
          );
        })}
        {purchase.items.length === 0 && (
          <p className="py-4 text-[12.5px] text-muted">
            Esta compra se registró solo con el total, sin desglose de productos.
          </p>
        )}
      </div>

      {purchase.items.length > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-dashed border-line pt-3">
          <span className="text-[12px] font-medium text-muted">Suma de productos</span>
          <span className="text-[13px] font-bold text-ink">{money2(total)}</span>
        </div>
      )}
      <div className="mt-1 flex items-center justify-between">
        <span className="text-[13px] font-bold text-ink">Total de la compra</span>
        <span className="font-display text-2xl font-semibold text-ink">{money2(purchase.total)}</span>
      </div>

      {purchase.notes && (
        <div className="mt-4 rounded-2xl bg-cream-50 px-4 py-3">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Notas</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink/80">{purchase.notes}</p>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-xl bg-[#FBEDE8] px-3 py-2 text-[12.5px] font-semibold text-[#A85333]">
          {error}
        </p>
      )}
    </Modal>
  );
}

export default function Purchases() {
  const [month, setMonth] = useState<string | null>(currentMonth());
  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('');
  const [selected, setSelected] = useState<Purchase | null>(null);
  const debouncedSearch = useDebounced(search);

  const { data, isLoading } = useQuery({
    queryKey: ['purchases', month, debouncedSearch, storeFilter],
    queryFn: () =>
      api.purchases({
        month: month ?? undefined,
        q: debouncedSearch || undefined,
        store: storeFilter || undefined,
      }),
  });

  const purchases = data?.purchases ?? [];
  const total = purchases.reduce((sum, purchase) => sum + purchase.total, 0);

  const groups = useMemo(() => {
    const map = new Map<string, Purchase[]>();
    for (const purchase of purchases) {
      const list = map.get(purchase.purchasedAt) ?? [];
      list.push(purchase);
      map.set(purchase.purchasedAt, list);
    }
    return [...map.entries()];
  }, [purchases]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Compras</h1>
          <p className="mt-0.5 text-[13px] text-muted">Todo lo que han comprado, ticket por ticket.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/compras/nueva?modo=ticket" className="hidden sm:block">
            <Button variant="secondary" size="sm">
              <Camera className="h-4 w-4" /> Ticket
            </Button>
          </Link>
          <Link to="/compras/nueva">
            <Button size="sm">
              <Plus className="h-4 w-4" /> Nueva compra
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {month ? (
            <>
              <MonthSwitcher month={month} onChange={setMonth} />
              <button
                onClick={() => setMonth(null)}
                className="rounded-xl px-2.5 py-2 text-[11.5px] font-bold text-muted transition hover:bg-cream-200/60 hover:text-ink"
              >
                Ver todo
              </button>
            </>
          ) : (
            <>
              <Badge tone="brand">Todas las compras</Badge>
              <button
                onClick={() => setMonth(currentMonth())}
                className="rounded-xl px-2.5 py-2 text-[11.5px] font-bold text-muted transition hover:bg-cream-200/60 hover:text-ink"
              >
                Volver a este mes
              </button>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar producto o tienda"
              className="h-10 w-[190px] bg-white pl-9 text-[13px] sm:w-[230px]"
            />
          </div>
          <Select
            value={storeFilter}
            onChange={(event) => setStoreFilter(event.target.value)}
            className="h-10 w-[130px] bg-white text-[12.5px] font-semibold sm:w-[160px]"
          >
            <option value="">Todas</option>
            {(data?.stores ?? []).map((store) => (
              <option key={store} value={store}>
                {store}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {!isLoading && purchases.length > 0 && (
        <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3">
          <p className="text-[12.5px] font-semibold text-brand-700">
            {purchases.length} {purchases.length === 1 ? 'compra' : 'compras'}
            {month ? ` en ${monthLabel(month).toLowerCase()}` : ' en total'}
          </p>
          <p className="text-[15px] font-bold text-brand-700">{money(total)}</p>
        </div>
      )}

      {isLoading ? (
        <PageLoader />
      ) : purchases.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ReceiptText className="h-6 w-6" />}
            title={debouncedSearch || storeFilter ? 'No encontramos compras' : 'Todavía no hay compras aquí'}
            description={
              debouncedSearch || storeFilter
                ? 'Prueba con otro producto, tienda o cambia de mes.'
                : 'Toma una foto del ticket o captura tu primera compra para empezar.'
            }
            action={
              <Link to="/compras/nueva">
                <Button>
                  <Plus className="h-4 w-4" /> Nueva compra
                </Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map(([date, list]) => (
            <section key={date}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <p className="text-[12px] font-bold capitalize text-muted">{relativeDate(date)}</p>
                <p className="text-[11px] font-medium text-muted">
                  {money(list.reduce((sum, purchase) => sum + purchase.total, 0))}
                </p>
              </div>
              <div className="space-y-2">
                {list.map((purchase) => (
                  <button
                    key={purchase.id}
                    onClick={() => setSelected(purchase)}
                    className="card flex w-full items-center gap-3 p-3.5 text-left transition hover:border-brand-200 hover:shadow-lift"
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-cream-100"
                      style={{ backgroundColor: purchase.userColor ?? '#2F6B58' }}
                    >
                      {purchase.source === 'ticket' ? (
                        <ReceiptText className="h-5 w-5" />
                      ) : (
                        <PencilLine className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[14px] font-bold text-ink">{purchase.store}</p>
                        {purchase.itemsCount === 0 && <Badge tone="neutral">solo total</Badge>}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] text-muted">
                        <Store className="h-3 w-3" />
                        {purchase.itemsCount} {purchase.itemsCount === 1 ? 'producto' : 'productos'}
                        <span className="text-line">•</span>
                        {purchase.userName}
                        <span className="text-line">•</span>
                        <span className="capitalize">{purchase.paymentMethod}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-[15px] font-bold text-ink">{money(purchase.total)}</p>
                      <ChevronRight className="h-4 w-4 text-muted/60" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {selected && (
        <PurchaseDetail
          purchase={selected}
          onClose={() => setSelected(null)}
          onUpdated={(purchase) => setSelected(purchase)}
        />
      )}
    </div>
  );
}

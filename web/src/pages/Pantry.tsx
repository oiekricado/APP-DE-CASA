import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChefHat,
  Minus,
  Package,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  CATEGORY_OPTIONS,
  UNIT_OPTIONS,
  categoryMeta,
  cn,
  money,
  money2,
  number,
} from '../lib/format';
import type { InventoryItem } from '../lib/types';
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
  useToast,
} from '../components/ui';

function AddItemModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('despensa');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pza');
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: () =>
      api.addInventoryItem({
        name: name.trim(),
        category,
        quantity: Math.max(0.01, Number(quantity.replace(',', '.')) || 1),
        unit,
        isFood: !['limpieza', 'higiene', 'mascotas', 'hogar'].includes(category),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast('Producto agregado a la despensa');
      setName('');
      setQuantity('1');
      setError('');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar el producto.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agregar a la despensa"
      description="Para lo que ya tenías en casa y no está en un ticket."
      footer={
        <div className="flex justify-end gap-2 pb-1">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            size="sm"
            loading={mutation.isPending}
            onClick={() => {
              if (!name.trim()) {
                setError('Escribe el nombre del producto.');
                return;
              }
              mutation.mutate();
            }}
          >
            Agregar
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Field label="Producto">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Arroz 1 kg"
            autoFocus
            className="bg-white"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cantidad">
            <Input
              inputMode="decimal"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="bg-white"
            />
          </Field>
          <Field label="Unidad">
            <Select value={unit} onChange={(event) => setUnit(event.target.value)} className="bg-white">
              {UNIT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Categoría">
          <Select value={category} onChange={(event) => setCategory(event.target.value)} className="bg-white">
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {categoryMeta(option).label}
              </option>
            ))}
          </Select>
        </Field>
        {error && <p className="text-[12.5px] font-semibold text-[#A85333]">{error}</p>}
      </div>
    </Modal>
  );
}

function EditItemModal({
  item,
  onClose,
}: {
  item: InventoryItem | null;
  onClose: () => void;
}) {
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));
  const [unit, setUnit] = useState(item?.unit ?? 'pza');
  const [category, setCategory] = useState(item?.category ?? 'despensa');
  const [name, setName] = useState(item?.name ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();

  const save = useMutation({
    mutationFn: () =>
      api.updateInventoryItem(item!.id, {
        name: name.trim(),
        quantity: Math.max(0, Number(quantity.replace(',', '.')) || 0),
        unit,
        category,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast('Despensa actualizada');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar.'),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteInventoryItem(item!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast('Producto eliminado');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos eliminar.'),
  });

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Editar producto"
      description="Ajusta cantidades cuando cocines o compres algo suelto."
      footer={
        <div className="flex items-center justify-between gap-2 pb-1">
          <Button
            variant="ghost"
            size="sm"
            className="text-[#B4472C] hover:bg-[#FBEDE8]"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-4 w-4" /> Eliminar
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button size="sm" loading={save.isPending} onClick={() => save.mutate()}>
              Guardar
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {confirmDelete && (
          <div className="rounded-2xl border border-[#E8B7A6] bg-[#FBEDE8] p-3.5">
            <p className="text-[13px] font-bold text-[#A85333]">¿Quitar de la despensa?</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                Sí, quitar
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        )}
        <Field label="Producto">
          <Input value={name} onChange={(event) => setName(event.target.value)} className="bg-white" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cantidad">
            <Input
              inputMode="decimal"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="bg-white"
            />
          </Field>
          <Field label="Unidad">
            <Select value={unit} onChange={(event) => setUnit(event.target.value)} className="bg-white">
              {UNIT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Categoría">
          <Select value={category} onChange={(event) => setCategory(event.target.value)} className="bg-white">
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {categoryMeta(option).label}
              </option>
            ))}
          </Select>
        </Field>
        {item && item.lastPrice > 0 && (
          <p className="rounded-xl bg-cream-50 px-3 py-2 text-[12px] text-muted">
            Último precio: <strong className="text-ink">{money2(item.lastPrice)}</strong> por {item.unit}
          </p>
        )}
        {error && <p className="text-[12.5px] font-semibold text-[#A85333]">{error}</p>}
      </div>
    </Modal>
  );
}

export default function Pantry() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('todos');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading } = useQuery({ queryKey: ['inventory'], queryFn: api.inventory });

  const adjust = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      api.updateInventoryItem(id, { delta }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory'] }),
    onError: (err) => toast(err instanceof ApiError ? err.message : 'No pudimos ajustar la cantidad.', 'error'),
  });

  const items = useMemo(() => {
    const list = data?.items ?? [];
    const term = search.trim().toLowerCase();
    return list.filter(
      (item) =>
        (filter === 'todos' || item.category === filter) &&
        (term === '' || item.name.toLowerCase().includes(term)),
    );
  }, [data, filter, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, InventoryItem[]>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [items]);

  const activeFilters = Array.from(new Set((data?.items ?? []).map((item) => item.category)));

  if (isLoading || !data) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Despensa</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Lo que hay en casa, actualizado con cada compra.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/recetas">
            <Button variant="secondary" size="sm">
              <ChefHat className="h-4 w-4" /> Recetas
            </Button>
          </Link>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Agregar
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="card p-3.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Productos</p>
          <p className="mt-1 font-display text-[26px] leading-none">{data.counts.total}</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Valor</p>
          <p className="mt-1 font-display text-[26px] leading-none">{money(data.totalValue)}</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Por acabarse</p>
          <p className="mt-1 font-display text-[26px] leading-none text-amber-600">{data.lowStock}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar en la despensa"
            className="h-10 bg-white pl-9 text-[13px]"
          />
        </div>
        <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          <button
            onClick={() => setFilter('todos')}
            className={cn(
              'shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition',
              filter === 'todos' ? 'bg-ink text-white' : 'bg-white text-muted shadow-sm',
            )}
          >
            Todos
          </button>
          {activeFilters.map((category) => {
            const meta = categoryMeta(category);
            return (
              <button
                key={category}
                onClick={() => setFilter(category)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition',
                  filter === category ? 'bg-ink text-white' : 'bg-white text-muted shadow-sm',
                )}
              >
                {meta.emoji} {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<PackageOpen className="h-6 w-6" />}
            title={search || filter !== 'todos' ? 'No hay nada con ese filtro' : 'La despensa está vacía'}
            description={
              search || filter !== 'todos'
                ? 'Prueba con otra búsqueda o categoría.'
                : 'Registra una compra o agrega lo que ya tienes en casa para empezar.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4" /> Agregar producto
                </Button>
                <Link to="/compras/nueva">
                  <Button variant="secondary">
                    <Package className="h-4 w-4" /> Registrar compra
                  </Button>
                </Link>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map(([category, list]) => {
            const meta = categoryMeta(category);
            return (
              <section key={category}>
                <div className="mb-2 flex items-center gap-2 px-1">
                  <span className="text-base">{meta.emoji}</span>
                  <h2 className="text-[13px] font-bold text-ink">{meta.label}</h2>
                  <span className="text-[11px] font-semibold text-muted">{list.length}</span>
                </div>
                <div className="card divide-y divide-line/60 overflow-hidden">
                  {list.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-3.5 py-3">
                      <button
                        onClick={() => setEditing(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[13.5px] font-bold text-ink">{item.name}</p>
                          {item.lowStock && (
                            <Badge tone="amber" className="shrink-0 py-0.5">
                              por acabarse
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-muted">
                          {number(item.quantity)} {item.unit}
                          {item.value > 0 && (
                            <>
                              <span className="mx-1 text-line">•</span>
                              {money2(item.value)}
                            </>
                          )}
                          {item.lastPrice > 0 && (
                            <>
                              <span className="mx-1 text-line">•</span>
                              {money2(item.lastPrice)}/{item.unit}
                            </>
                          )}
                        </p>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => adjust.mutate({ id: item.id, delta: -1 })}
                          disabled={adjust.isPending}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-cream-100 text-muted transition hover:bg-cream-200 hover:text-ink disabled:opacity-40"
                          aria-label={`Quitar uno de ${item.name}`}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => adjust.mutate({ id: item.id, delta: 1 })}
                          disabled={adjust.isPending}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 transition hover:bg-brand-100 disabled:opacity-40"
                          aria-label={`Agregar uno de ${item.name}`}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditing(item)}
                          className="ml-0.5 flex h-8 w-8 items-center justify-center rounded-lg text-muted/70 transition hover:bg-cream-100 hover:text-ink"
                          aria-label={`Editar ${item.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Card className="flex items-center gap-3 bg-gradient-to-br from-brand-500 to-brand-700 p-4 text-cream-100">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15">
          <Sparkles className="h-5 w-5 text-amber-400" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-white">¿No sabes qué cocinar?</p>
          <p className="text-[11.5px] leading-snug text-cream-200/80">
            Genera recetas con lo que ya tienes en la despensa.
          </p>
        </div>
        <Link to="/recetas" className="shrink-0">
          <Button size="sm" variant="amber">
            <ChefHat className="h-4 w-4" /> Cocinar
          </Button>
        </Link>
      </Card>

      <AddItemModal open={addOpen} onClose={() => setAddOpen(false)} />
      {editing && <EditItemModal item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

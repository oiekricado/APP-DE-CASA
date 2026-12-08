import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  ImagePlus,
  Info,
  Loader2,
  PencilLine,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { compressImage } from '../lib/image';
import {
  CATEGORY_OPTIONS,
  PAYMENT_OPTIONS,
  UNIT_OPTIONS,
  categoryMeta,
  cn,
  guessCategory,
  money,
  money2,
  todayISO,
} from '../lib/format';
import type { PurchaseInput, ReceiptDraft } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
} from '../components/ui';

const DRAFT_KEY = 'casa-borrador-compra';
const MAX_ITEMS = 120;

interface DraftItem {
  key: string;
  name: string;
  quantity: string;
  unit: string;
  total: string;
  category: string;
}

function makeItem(): DraftItem {
  return {
    key:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2),
    name: '',
    quantity: '1',
    unit: 'pza',
    total: '',
    category: 'otros',
  };
}

function parseAmount(value: string): number {
  const parsed = Number(value.replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizePayment(raw?: string): string {
  const value = (raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (value.includes('credito')) return 'tarjeta crédito';
  if (value.includes('debito')) return 'tarjeta débito';
  if (value.includes('transfer')) return 'transferencia';
  if (value.includes('vale')) return 'vales';
  if (value.includes('tarjeta')) return 'tarjeta débito';
  return 'efectivo';
}

function useProductSuggestions(term: string) {
  const [debounced, setDebounced] = useState(term);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(term), 280);
    return () => window.clearTimeout(timer);
  }, [term]);

  return useQuery({
    queryKey: ['product-suggest', debounced],
    queryFn: () => api.suggestProducts(debounced),
    enabled: debounced.trim().length >= 2,
    staleTime: 60_000,
  }).data?.products ?? [];
}

function ItemRow({
  item,
  index,
  canRemove,
  onChange,
  onRemove,
}: {
  item: DraftItem;
  index: number;
  canRemove: boolean;
  onChange: (patch: Partial<DraftItem>) => void;
  onRemove: () => void;
}) {
  const suggestions = useProductSuggestions(item.name);
  const listId = `productos-${item.key}`;
  const quantity = parseAmount(item.quantity) || 1;
  const total = parseAmount(item.total);
  const meta = categoryMeta(item.category);

  function handleName(value: string) {
    const match = suggestions.find(
      (suggestion) => suggestion.name.toLowerCase() === value.toLowerCase(),
    );
    const patch: Partial<DraftItem> = { name: value };
    if (match) {
      patch.unit = match.unit;
      if (item.category === 'otros') patch.category = match.category;
      if (!item.total && match.unitPrice > 0) patch.total = String(match.unitPrice);
    } else if (item.category === 'otros' && value.trim().length > 2) {
      const guessed = guessCategory(value);
      if (guessed !== 'otros') patch.category = guessed;
    }
    onChange(patch);
  }

  return (
    <div className="rounded-2xl border border-line bg-cream-50/60 p-3">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[11px] font-bold text-muted">
          {index + 1}
        </span>
        <Input
          list={listId}
          value={item.name}
          onChange={(event) => handleName(event.target.value)}
          placeholder="¿Qué compraste? Ej. Leche entera 1 L"
          className="h-10 border-transparent bg-white py-2 font-semibold"
          aria-label="Producto"
        />
        <datalist id={listId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion.normalized} value={suggestion.name}>
              {money(suggestion.unitPrice)}/{suggestion.unit} · {suggestion.lastStore}
            </option>
          ))}
        </datalist>
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[#FBEDE8] hover:text-[#B4472C] disabled:opacity-30"
          aria-label="Quitar producto"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-[80px_1fr_1.15fr] gap-2 sm:grid-cols-[80px_110px_120px]">
        <div>
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted sm:hidden">
            Cant.
          </span>
          <Input
            inputMode="decimal"
            value={item.quantity}
            onChange={(event) => onChange({ quantity: event.target.value })}
            placeholder="1"
            className="h-10 bg-white py-2 text-center font-semibold"
            aria-label="Cantidad"
          />
        </div>
        <div>
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted sm:hidden">
            Unidad
          </span>
          <Select
            value={item.unit}
            onChange={(event) => onChange({ unit: event.target.value })}
            className="h-10 bg-white py-2 font-semibold"
            aria-label="Unidad"
          >
            {UNIT_OPTIONS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted sm:hidden">
            Precio total
          </span>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">
              $
            </span>
            <Input
              inputMode="decimal"
              value={item.total}
              onChange={(event) => onChange({ total: event.target.value })}
              placeholder="0.00"
              className="h-10 bg-white py-2 pl-7 font-bold"
              aria-label="Precio total"
            />
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg text-[13px]',
              meta.bg,
            )}
          >
            {meta.emoji}
          </span>
          <Select
            value={item.category}
            onChange={(event) => onChange({ category: event.target.value })}
            className="h-8 w-auto border-none bg-transparent py-0 pr-7 text-[11.5px] font-bold text-muted"
            aria-label="Categoría"
          >
            {CATEGORY_OPTIONS.map((category) => (
              <option key={category} value={category}>
                {categoryMeta(category).label}
              </option>
            ))}
          </Select>
        </div>
        {total > 0 && quantity > 0 && (
          <span className="text-[11px] font-medium text-muted">
            {money2(total / quantity)} / {item.unit}
          </span>
        )}
      </div>
    </div>
  );
}

function TicketScanner({
  aiEnabled,
  onResult,
  onManual,
}: {
  aiEnabled: boolean;
  onResult: (draft: ReceiptDraft, image: string) => void;
  onManual: () => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiDisabled, setAiDisabled] = useState(false);
  const showAiDisabled = aiDisabled || !aiEnabled;
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  async function analyze(image: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await api.scanReceipt(image);
      onResult(response.draft, image);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ai_disabled') {
        setAiDisabled(true);
      }
      setError(err instanceof Error ? err.message : 'No pudimos leer el ticket.');
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const image = await compressImage(file);
      setPreview(image);
      await analyze(image);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'No pudimos leer el ticket.');
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="relative bg-gradient-to-br from-brand-600 to-brand-800 px-5 py-6 text-cream-100">
        <div className="grain pointer-events-none absolute inset-0 opacity-25" />
        <div className="relative flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Sparkles className="h-5 w-5 text-amber-400" />
          </span>
          <div>
            <h2 className="font-display text-[23px] leading-tight text-white">Foto al ticket</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-cream-200/80">
              Toma la foto completa, con buena luz y sin sombras. La IA lee la tienda, la fecha y cada
              producto.
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFile}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />

        {preview ? (
          <div className="relative overflow-hidden rounded-2xl border border-line bg-cream-100">
            <img src={preview} alt="Ticket" className="max-h-[360px] w-full object-contain" />
            {busy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/55 text-white backdrop-blur-[1px]">
                <Loader2 className="h-7 w-7 animate-spin" />
                <p className="text-sm font-bold">Leyendo el ticket…</p>
                <p className="text-[11px] text-white/70">Suele tardar entre 5 y 20 segundos</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-cream-50 px-4 py-9 text-center">
            <ImagePlus className="h-8 w-8 text-muted/60" />
            <p className="mt-2 text-sm font-bold text-ink">Aún no hay foto</p>
            <p className="mt-0.5 text-[12px] text-muted">JPG, PNG o WebP · se comprime antes de subir</p>
          </div>
        )}

        {busy ? (
          <p className="mt-4 flex items-center justify-center gap-2 text-[13px] font-semibold text-brand-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Procesando con IA…
          </p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button onClick={() => cameraRef.current?.click()} size="lg">
              <Camera className="h-5 w-5" /> {preview ? 'Tomar otra foto' : 'Tomar foto'}
            </Button>
            <Button variant="secondary" size="lg" onClick={() => galleryRef.current?.click()}>
              <Upload className="h-4 w-4" /> Elegir de galería
            </Button>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#FBEDE8] px-3.5 py-3 text-[12.5px] font-semibold text-[#A85333]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
          </div>
        )}
        {error && preview && !busy && (
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => analyze(preview)}>
            <RefreshCw className="h-3.5 w-3.5" /> Reintentar con esta foto
          </Button>
        )}

        {showAiDisabled && (
          <div className="mt-4 rounded-2xl bg-amber-100/70 p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-amber-600">
              <Info className="h-4 w-4" /> La IA no está configurada
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-amber-600/90">
              Agrega <code className="rounded bg-white/60 px-1">AI_API_KEY</code> en las variables del
              servidor y reinicia la app. Mientras tanto, puedes capturar la compra a mano.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={onManual}>
                <PencilLine className="h-4 w-4" /> Capturar a mano
              </Button>
              <Link to="/ajustes">
                <Button size="sm" variant="secondary">
                  Ver ajustes
                </Button>
              </Link>
            </div>
          </div>
        )}

        <p className="mt-4 flex items-center gap-1.5 text-[11.5px] leading-snug text-muted">
          <Check className="h-3.5 w-3.5 shrink-0 text-brand-500" />
          Tus fotos se guardan en tu servidor, no en servicios externos.
        </p>
      </div>
    </Card>
  );
}

export default function NewPurchase() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [mode, setMode] = useState<'manual' | 'ticket'>(
    searchParams.get('modo') === 'ticket' ? 'ticket' : 'manual',
  );
  const [store, setStore] = useState('');
  const [date, setDate] = useState(todayISO());
  const [payment, setPayment] = useState('efectivo');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([makeItem()]);
  const [totalOverride, setTotalOverride] = useState<string | null>(null);
  const [scanImage, setScanImage] = useState<string | null>(null);
  const [scanDraft, setScanDraft] = useState<ReceiptDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  const settingsQuery = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  const storesQuery = useQuery({ queryKey: ['purchase-stores'], queryFn: () => api.purchases({}) });

  // Recuperar borrador
  useEffect(() => {
    try {
      const stored = localStorage.getItem(DRAFT_KEY);
      if (!stored) return;
      const draft = JSON.parse(stored) as {
        store?: string;
        date?: string;
        payment?: string;
        notes?: string;
        totalOverride?: string | null;
        items?: DraftItem[];
      };
      const hasContent =
        Boolean(draft.store?.trim()) ||
        (draft.items ?? []).some((item) => item.name?.trim().length > 0);
      if (hasContent && draft.items?.length) {
        setStore(draft.store ?? '');
        setDate(draft.date ?? todayISO());
        setPayment(draft.payment ?? 'efectivo');
        setNotes(draft.notes ?? '');
        setTotalOverride(draft.totalOverride ?? null);
        setItems(draft.items);
        setRestored(true);
      }
    } catch {
      localStorage.removeItem(DRAFT_KEY);
    }
  }, []);

  // Guardar borrador
  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ store, date, payment, notes, totalOverride, items }),
      );
    }, 400);
    return () => window.clearTimeout(timer);
  }, [store, date, payment, notes, totalOverride, items]);

  const itemsSum = useMemo(
    () => items.reduce((sum, item) => sum + parseAmount(item.total), 0),
    [items],
  );
  const effectiveTotal =
    totalOverride !== null && totalOverride.trim() !== ''
      ? parseAmount(totalOverride)
      : itemsSum;

  const mutation = useMutation({
    mutationFn: (payload: PurchaseInput) => api.createPurchase(payload),
    onSuccess: () => {
      localStorage.removeItem(DRAFT_KEY);
      queryClient.invalidateQueries();
      toast('Compra guardada. La despensa ya está actualizada.');
      navigate('/compras');
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'No pudimos guardar la compra.');
    },
  });

  function updateItem(key: string, patch: Partial<DraftItem>) {
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  function removeItem(key: string) {
    setItems((list) => (list.length === 1 ? [makeItem()] : list.filter((item) => item.key !== key)));
  }

  function handleScan(draft: ReceiptDraft, image: string) {
    setScanDraft(draft);
    setScanImage(image);
    setRestored(false);
    setStore(draft.store === 'Ticket' ? '' : draft.store);
    setDate(draft.purchasedAt || todayISO());
    setPayment(normalizePayment(draft.paymentMethod));
    setTotalOverride(draft.total > 0 ? String(draft.total) : null);
    setItems(
      draft.items.length > 0
        ? draft.items.map((item) => ({
            key:
              typeof crypto !== 'undefined' && 'randomUUID' in crypto
                ? crypto.randomUUID()
                : Math.random().toString(36).slice(2),
            name: item.name,
            quantity: String(item.quantity || 1),
            unit: item.unit || 'pza',
            total: String(item.total || item.unitPrice || ''),
            category: item.category || 'otros',
          }))
        : [makeItem()],
    );
    setMode('manual');
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSubmit() {
    setError(null);
    const validItems = items.filter((item) => item.name.trim().length > 0);
    const invalid = validItems.find((item) => parseAmount(item.total) < 0);
    if (invalid) {
      setError('Revisa los precios: no pueden ser negativos.');
      return;
    }
    if (validItems.length === 0 && effectiveTotal <= 0) {
      setError('Agrega al menos un producto o escribe el total de la compra.');
      return;
    }
    if (totalOverride !== null && totalOverride.trim() !== '' && effectiveTotal <= 0) {
      setError('El total no puede ser cero si escribiste un monto.');
      return;
    }

    const payload: PurchaseInput = {
      store: store.trim() || 'Sin tienda',
      purchasedAt: date || todayISO(),
      total: effectiveTotal > 0 ? Number(effectiveTotal.toFixed(2)) : undefined,
      paymentMethod: payment,
      notes: notes.trim(),
      source: scanDraft ? 'ticket' : 'manual',
      items: validItems.map((item) => ({
        name: item.name.trim(),
        category: item.category,
        quantity: parseAmount(item.quantity) || 1,
        unit: item.unit,
        total: Number(parseAmount(item.total).toFixed(2)),
        isFood: !['limpieza', 'higiene', 'mascotas', 'hogar'].includes(item.category),
      })),
    };
    if (scanImage) payload.imageDataUrl = scanImage;
    mutation.mutate(payload);
  }

  const storeOptions = Array.from(
    new Set([
      'Walmart',
      'Soriana',
      'Bodega Aurrera',
      'Chedraui',
      'La Comer',
      'OXXO',
      'Mercado',
      'Costco',
      'Sam’s Club',
      ...(storesQuery.data?.stores ?? []),
    ]),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            to="/compras"
            className="mb-1.5 inline-flex items-center gap-1 text-[12px] font-bold text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Compras
          </Link>
          <h1 className="text-[26px] leading-tight">Nueva compra</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Mientras más completo, mejores serán tus estadísticas.
          </p>
        </div>
        <Button
          onClick={handleSubmit}
          loading={mutation.isPending}
          className="hidden sm:inline-flex"
        >
          <Save className="h-4 w-4" /> Guardar
        </Button>
      </div>

      <SegmentedControl
        value={mode}
        onChange={(value) => {
          setMode(value);
          setError(null);
        }}
        options={[
          { value: 'manual', label: 'A mano', icon: <Plus className="h-4 w-4" /> },
          { value: 'ticket', label: 'Escanear ticket', icon: <Camera className="h-4 w-4" /> },
        ]}
      />

      {mode === 'ticket' ? (
        <TicketScanner
          aiEnabled={settingsQuery.data ? Boolean(settingsQuery.data.aiEnabled) : true}
          onResult={handleScan}
          onManual={() => setMode('manual')}
        />
      ) : (
        <>
          {restored && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
              <Info className="h-4 w-4 shrink-0 text-brand-600" />
              <p className="flex-1 text-[12.5px] font-semibold text-brand-700">
                Recuperamos el borrador que dejaste. Puedes seguir donde ibas.
              </p>
              <button
                onClick={() => {
                  localStorage.removeItem(DRAFT_KEY);
                  setRestored(false);
                }}
                className="rounded-lg p-1 text-brand-600 hover:bg-brand-100"
                aria-label="Descartar borrador"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {scanDraft && (
            <div className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-white p-3 shadow-sm">
              {scanImage && (
                <img
                  src={scanImage}
                  alt="Ticket escaneado"
                  className="h-14 w-14 rounded-xl object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <Badge tone="good">
                  <Check className="h-3 w-3" /> Leído con IA
                </Badge>
                <p className="mt-1 text-[12.5px] font-semibold text-ink">
                  Revisa los productos y corrige lo que haga falta antes de guardar.
                </p>
              </div>
              <button
                onClick={() => {
                  setScanDraft(null);
                  setScanImage(null);
                  setMode('ticket');
                }}
                className="shrink-0 rounded-xl px-2.5 py-2 text-[11.5px] font-bold text-brand-600 hover:bg-brand-50"
              >
                Volver a escanear
              </button>
            </div>
          )}

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-ink">Datos de la compra</h2>
              <span className="text-[11px] font-medium text-muted">Opcional, pero útil</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Tienda" htmlFor="store">
                <Input
                  id="store"
                  list="tiendas"
                  value={store}
                  onChange={(event) => setStore(event.target.value)}
                  placeholder="Ej. Bodega Aurrera"
                  className="bg-white"
                />
                <datalist id="tiendas">
                  {storeOptions.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
              </Field>
              <Field label="Fecha" htmlFor="date">
                <Input
                  id="date"
                  type="date"
                  value={date}
                  max={todayISO()}
                  onChange={(event) => setDate(event.target.value)}
                  className="bg-white"
                />
              </Field>
              <Field label="Forma de pago" htmlFor="payment">
                <Select
                  id="payment"
                  value={payment}
                  onChange={(event) => setPayment(event.target.value)}
                  className="bg-white capitalize"
                >
                  {PAYMENT_OPTIONS.map((option) => (
                    <option key={option} value={option} className="capitalize">
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-bold text-ink">Productos</h2>
                <p className="text-[11.5px] text-muted">
                  Escribe el precio total de cada línea, como en el ticket.
                </p>
              </div>
              <span className="rounded-full bg-cream-100 px-2.5 py-1 text-[11px] font-bold text-muted">
                {items.filter((item) => item.name.trim()).length}
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {items.map((item, index) => (
                <ItemRow
                  key={item.key}
                  item={item}
                  index={index}
                  canRemove={items.length > 1}
                  onChange={(patch) => updateItem(item.key, patch)}
                  onRemove={() => removeItem(item.key)}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (items.length >= MAX_ITEMS) return;
                setItems((list) => [...list, makeItem()]);
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-50/50 py-3 text-[13px] font-bold text-brand-600 transition hover:bg-brand-50"
            >
              <Plus className="h-4 w-4" /> Agregar otro producto
            </button>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[13px] text-muted">Suma de productos</p>
                <p className="text-lg font-bold text-ink">{money2(itemsSum)}</p>
              </div>
              <div className="w-[170px]">
                <Field label="Total de la compra">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted">
                      $
                    </span>
                    <Input
                      inputMode="decimal"
                      value={totalOverride ?? (itemsSum > 0 ? itemsSum.toFixed(2) : '')}
                      onChange={(event) => setTotalOverride(event.target.value)}
                      placeholder="0.00"
                      className="bg-white pl-7 text-right text-lg font-bold"
                    />
                  </div>
                </Field>
              </div>
            </div>
            {totalOverride !== null && totalOverride.trim() !== '' && Math.abs(parseAmount(totalOverride) - itemsSum) > 0.5 && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-cream-100 px-3 py-2">
                <p className="text-[11.5px] leading-snug text-muted">
                  El total no coincide con la suma de productos (puede haber descuentos o productos
                  sueltos).
                </p>
                <button
                  type="button"
                  onClick={() => setTotalOverride(null)}
                  className="shrink-0 text-[11px] font-bold text-brand-600"
                >
                  Usar suma
                </button>
              </div>
            )}

            <Field label="Notas de la compra" htmlFor="notes-2" className="mt-4">
              <Textarea
                id="notes-2"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                placeholder="Algo que quieras recordar (opcional)"
                maxLength={1000}
                className="bg-white"
              />
            </Field>
          </Card>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl bg-[#FBEDE8] px-4 py-3 text-[13px] font-semibold text-[#A85333]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2 pb-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                localStorage.removeItem(DRAFT_KEY);
                navigate('/');
              }}
              className="sm:w-auto"
            >
              Cancelar
            </Button>
            <Button onClick={handleSubmit} loading={mutation.isPending} size="lg" className="sm:w-auto">
              <Save className="h-4 w-4" /> Guardar compra · {money(effectiveTotal)}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

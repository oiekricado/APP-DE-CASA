import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Info,
  Minus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TriangleAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  COOKBOOK_CATEGORIES,
  UNIT_OPTIONS,
  cn,
  cookbookCategoryMeta,
  number,
} from '../lib/format';
import type {
  CookbookIngredient,
  CookbookIngredientStatus,
  CookbookPayload,
  CookbookRecipe,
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
  SegmentedControl,
  Select,
  Textarea,
  useToast,
} from '../components/ui';

// ── Auxiliares ──────────────────────────────────────────────────────────────

function newKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

interface FormIngredient {
  key: string;
  name: string;
  quantity: string;
  unit: string;
}

function makeIngredient(name = '', quantity = '', unit = 'pza'): FormIngredient {
  return { key: newKey(), name, quantity, unit };
}

function parseQuantity(value: string): number {
  const clean = value.trim().replace(',', '.');
  const mixed = clean.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = clean.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const parsed = Number(clean.replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatRequired(quantity: number, unit: string): string {
  return `${number(quantity)} ${unit}`;
}

function formatMissing(item: { name: string; missingAmount: number; unit: string }): string {
  return `${item.name} (${formatRequired(item.missingAmount, item.unit)})`;
}

const STATUS_META: Record<
  CookbookIngredientStatus,
  {
    badgeTone: 'good' | 'amber' | 'warn' | 'info';
    box: string;
    text: string;
    icon: typeof CheckCircle2;
    label: string;
  }
> = {
  ok: {
    badgeTone: 'good',
    box: 'bg-[#E4F3E9] text-[#2C7A4B]',
    text: 'text-[#2C7A4B]',
    icon: CheckCircle2,
    label: 'En despensa',
  },
  low: {
    badgeTone: 'amber',
    box: 'bg-amber-100 text-amber-700',
    text: 'text-amber-700',
    icon: TriangleAlert,
    label: 'No alcanza',
  },
  missing: {
    badgeTone: 'warn',
    box: 'bg-[#FBEDE8] text-[#A85333]',
    text: 'text-[#A85333]',
    icon: XCircle,
    label: 'Falta',
  },
  check: {
    badgeTone: 'info',
    box: 'bg-[#E8EEF5] text-[#456A8C]',
    text: 'text-[#456A8C]',
    icon: Info,
    label: 'Revisa cantidad',
  },
};

function ingredientDetail(ingredient: CookbookIngredient): string {
  const differentName =
    ingredient.inventoryName &&
    ingredient.inventoryName.toLowerCase() !== ingredient.name.toLowerCase();
  const nameHint = differentName ? ` · ${ingredient.inventoryName}` : '';

  if (ingredient.status === 'ok') {
    return `Tienes ${formatRequired(ingredient.available ?? 0, ingredient.unit)} en despensa${nameHint}`;
  }
  if (ingredient.status === 'low') {
    return `Tienes ${formatRequired(ingredient.available ?? 0, ingredient.unit)}${nameHint} · faltan ${formatRequired(
      ingredient.missingAmount,
      ingredient.unit,
    )}`;
  }
  if (ingredient.status === 'missing') {
    return ingredient.inventoryId
      ? `Está en despensa pero en cero · te falta ${formatRequired(ingredient.quantity, ingredient.unit)}`
      : `No está en la despensa · te falta ${formatRequired(ingredient.quantity, ingredient.unit)}`;
  }
  return `En despensa hay ${formatRequired(
    ingredient.inventoryQuantity ?? 0,
    ingredient.inventoryUnit ?? '',
  )}${nameHint} · la receta pide ${formatRequired(ingredient.quantity, ingredient.unit)}`;
}

// ── Formulario de platillo ──────────────────────────────────────────────────

function RecipeFormModal({
  recipe,
  onClose,
  onSaved,
}: {
  recipe: CookbookRecipe | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const [name, setName] = useState(recipe?.name ?? '');
  const [description, setDescription] = useState(recipe?.description ?? '');
  const [category, setCategory] = useState(recipe?.category ?? 'comida');
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [minutes, setMinutes] = useState(recipe ? String(recipe.minutes) : '30');
  const [notes, setNotes] = useState(recipe?.notes ?? '');
  const [stepsText, setStepsText] = useState((recipe?.steps ?? []).join('\n'));
  const [ingredients, setIngredients] = useState<FormIngredient[]>(
    recipe
      ? recipe.ingredients.map((ingredient) =>
          makeIngredient(ingredient.name, String(ingredient.quantity), ingredient.unit),
        )
      : [makeIngredient(), makeIngredient(), makeIngredient()],
  );
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();

  const inventoryQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: api.inventory,
    staleTime: 30_000,
  });
  const pantryItems = inventoryQuery.data?.items ?? [];

  function updateIngredient(key: string, patch: Partial<FormIngredient>) {
    setIngredients((list) =>
      list.map((ingredient) => (ingredient.key === key ? { ...ingredient, ...patch } : ingredient)),
    );
  }

  function handleName(key: string, value: string) {
    const match = pantryItems.find((item) => item.name.toLowerCase() === value.trim().toLowerCase());
    updateIngredient(key, { name: value, ...(match ? { unit: match.unit } : {}) });
  }

  function removeIngredient(key: string) {
    setIngredients((list) => {
      if (list.length <= 1) return [makeIngredient()];
      return list.filter((ingredient) => ingredient.key !== key);
    });
  }

  const save = useMutation({
    mutationFn: () => {
      const cleanIngredients = ingredients
        .filter((ingredient) => ingredient.name.trim().length > 0)
        .map((ingredient) => ({
          name: ingredient.name.trim(),
          quantity: parseQuantity(ingredient.quantity),
          unit: ingredient.unit,
        }));
      const payload: CookbookPayload = {
        name: name.trim(),
        description: description.trim(),
        category,
        servings,
        minutes: Math.max(0, Math.round(Number(minutes) || 0)),
        ingredients: cleanIngredients,
        steps: stepsText
          .split(/\r?\n/)
          .map((step) => step.trim())
          .filter(Boolean),
        notes: notes.trim(),
      };
      return recipe
        ? api.updateCookbookRecipe(recipe.id, payload)
        : api.createCookbookRecipe(payload);
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['cookbook'] });
      toast(recipe ? 'Platillo actualizado' : 'Platillo guardado en tu recetario');
      onSaved(response.recipe.id);
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos guardar el platillo.'),
  });

  function handleSave() {
    if (!name.trim()) {
      setError('Ponle nombre al platillo.');
      return;
    }
    const withName = ingredients.filter((ingredient) => ingredient.name.trim().length > 0);
    if (withName.length === 0) {
      setError('Agrega al menos un ingrediente.');
      return;
    }
    const bad = withName.find((ingredient) => !(parseQuantity(ingredient.quantity) > 0));
    if (bad) {
      setError(`Escribe una cantidad mayor a cero para "${bad.name.trim()}".`);
      return;
    }
    setError('');
    save.mutate();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={recipe ? 'Editar platillo' : 'Nuevo platillo'}
      description="Escribe las cantidades para dos personas. La app las compara con tu despensa."
      wide
      footer={
        <div className="flex justify-end gap-2 pb-1">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="sm" loading={save.isPending} onClick={handleSave}>
            Guardar platillo
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre del platillo">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Arroz rojo con jitomate"
            autoFocus
            maxLength={100}
            className="bg-white font-semibold"
          />
        </Field>

        <div>
          <p className="label">Categoría</p>
          <div className="flex flex-wrap gap-1.5">
            {COOKBOOK_CATEGORIES.map((key) => {
              const meta = cookbookCategoryMeta(key);
              const active = category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold transition',
                    active
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-line bg-white text-muted hover:border-brand-200',
                  )}
                >
                  <span>{meta.emoji}</span> {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="label">Porciones</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setServings((value) => Math.max(1, value - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-white text-muted transition hover:text-ink"
                aria-label="Menos porciones"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-cream-50 px-3">
                <span className="font-display text-[22px] leading-none text-ink">{servings}</span>
                <span className="text-[12px] font-semibold text-muted">
                  {servings === 1 ? 'persona' : 'personas'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setServings((value) => Math.min(12, value + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-white text-muted transition hover:text-ink"
                aria-label="Más porciones"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] text-muted">
              {servings === 2
                ? 'Cantidades para dos personas.'
                : `Cantidades para ${servings} personas.`}
            </p>
          </div>
          <Field label="Tiempo aproximado (min)" hint="Opcional. Sirve como referencia.">
            <Input
              type="number"
              min={0}
              max={1440}
              inputMode="numeric"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              className="bg-white"
            />
          </Field>
        </div>

        <Field label="Descripción corta (opcional)">
          <Textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ej. El clásico de casa para acompañar la comida"
            maxLength={600}
            className="bg-white"
          />
        </Field>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="label mb-0">Ingredientes</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700">
              <Users className="h-3 w-3" /> Para {servings} {servings === 1 ? 'persona' : 'personas'}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Elige ingredientes de tu despensa para que la app reconozca lo que ya tienes; si escribes
            uno nuevo, también lo comparará.
          </p>

          <datalist id="pantry-ingredient-options">
            {pantryItems.map((item) => (
              <option key={item.id} value={item.name}>
                {number(item.quantity)} {item.unit} en despensa
              </option>
            ))}
          </datalist>

          <div className="mt-2 space-y-2">
            {ingredients.map((ingredient, index) => (
              <div
                key={ingredient.key}
                className="rounded-2xl border border-line bg-cream-50/70 p-2.5 sm:flex sm:items-center sm:gap-2"
              >
                <div className="flex items-center gap-2 sm:flex-1">
                  <Input
                    list="pantry-ingredient-options"
                    value={ingredient.name}
                    onChange={(event) => handleName(ingredient.key, event.target.value)}
                    placeholder={`Ingrediente ${index + 1} (ej. Jitomate)`}
                    className="flex-1 bg-white"
                    aria-label={`Ingrediente ${index + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => removeIngredient(ingredient.key)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[#FBEDE8] hover:text-[#B4472C] sm:hidden"
                    aria-label="Quitar ingrediente"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2 sm:mt-0">
                  <Input
                    inputMode="decimal"
                    value={ingredient.quantity}
                    onChange={(event) =>
                      updateIngredient(ingredient.key, { quantity: event.target.value })
                    }
                    placeholder="Cant."
                    className="w-[84px] bg-white text-center font-semibold"
                    aria-label="Cantidad"
                  />
                  <Select
                    value={ingredient.unit}
                    onChange={(event) =>
                      updateIngredient(ingredient.key, { unit: event.target.value })
                    }
                    className="w-[104px] bg-white"
                    aria-label="Unidad"
                  >
                    {UNIT_OPTIONS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => removeIngredient(ingredient.key)}
                    className="ml-auto hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-[#FBEDE8] hover:text-[#B4472C] sm:flex"
                    aria-label="Quitar ingrediente"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIngredients((list) => [...list, makeIngredient()])}
            disabled={ingredients.length >= 60}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-50/50 py-3 text-[13px] font-bold text-brand-600 transition hover:bg-brand-50 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Agregar ingrediente
          </button>
        </div>

        <Field label="Preparación" hint="Escribe un paso por línea. La app los numera por ti.">
          <Textarea
            rows={5}
            value={stepsText}
            onChange={(event) => setStepsText(event.target.value)}
            placeholder={'Ej.\nLavar el arroz y escurrir.\nFreír la cebolla y el jitomate.\nAgregar el arroz y cocer 20 minutos.'}
            className="bg-white"
          />
        </Field>

        <Field label="Notas o tips (opcional)">
          <Textarea
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ej. queda mejor con caldo de pollo"
            maxLength={1000}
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

// ── Detalle del platillo ────────────────────────────────────────────────────

function RecipeDetailModal({
  recipe,
  onClose,
  onEdit,
}: {
  recipe: CookbookRecipe;
  onClose: () => void;
  onEdit: (recipe: CookbookRecipe) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();
  const meta = cookbookCategoryMeta(recipe.category);

  const remove = useMutation({
    mutationFn: () => api.deleteCookbookRecipe(recipe.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cookbook'] });
      toast('Platillo eliminado del recetario');
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'No pudimos eliminar el platillo.'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={recipe.name}
      description={`${meta.emoji} ${recipe.categoryLabel} · Para ${recipe.servings} ${
        recipe.servings === 1 ? 'persona' : 'personas'
      } · ${recipe.minutes} min`}
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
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
              Cerrar
            </Button>
            <Button size="sm" onClick={() => onEdit(recipe)}>
              <Pencil className="h-4 w-4" /> Editar platillo
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {confirmDelete && (
          <div className="rounded-2xl border border-[#E8B7A6] bg-[#FBEDE8] p-3.5">
            <p className="text-[13px] font-bold text-[#A85333]">
              ¿Eliminar “{recipe.name}” del recetario?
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

        {recipe.missingCount > 0 ? (
          <div className="rounded-2xl bg-amber-100/70 p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-amber-700">
              <TriangleAlert className="h-4 w-4" /> Te hace falta para este platillo
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {recipe.missing.map((item, index) => (
                <span
                  key={`${item.name}-${item.unit}-${index}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-[12px] font-bold text-amber-700 shadow-sm"
                >
                  {item.name}
                  <span className="font-semibold text-amber-600">
                    {item.status === 'low' ? 'faltan ' : ''}
                    {formatRequired(item.missingAmount, item.unit)}
                  </span>
                </span>
              ))}
            </div>
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-amber-700/80">
              Calculado con lo que hay hoy en tu despensa. Si compras o registras los faltantes, vuelve
              a abrir el platillo y se actualizará.
            </p>
          </div>
        ) : recipe.checkCount > 0 ? (
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#E8EEF5] px-4 py-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#456A8C]" />
            <p className="text-[12.5px] font-semibold leading-relaxed text-[#456A8C]">
              Tienes todos los ingredientes. En los marcados con azul la despensa usa otra unidad;
              revisa que la cantidad alcance.
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#E4F3E9] px-4 py-3.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2C7A4B]" />
            <p className="text-[12.5px] font-semibold leading-relaxed text-[#2C7A4B]">
              Puedes cocinarlo ahora: tienes todo lo necesario en la despensa.
            </p>
          </div>
        )}

        {recipe.description && (
          <p className="text-[13px] leading-relaxed text-muted">{recipe.description}</p>
        )}

        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-ink">Ingredientes</h3>
            <span className="text-[11px] font-semibold text-muted">
              Para {recipe.servings} {recipe.servings === 1 ? 'persona' : 'personas'}
            </span>
          </div>
          <div className="mt-2 space-y-2">
            {recipe.ingredients.map((ingredient) => {
              const status = STATUS_META[ingredient.status];
              const Icon = status.icon;
              return (
                <div
                  key={ingredient.id}
                  className="flex items-start gap-3 rounded-2xl border border-line/70 bg-white px-3.5 py-3"
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                      status.box,
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[13px] font-bold text-ink">{ingredient.name}</p>
                      <p className="shrink-0 text-[12.5px] font-bold text-ink">
                        {formatRequired(ingredient.quantity, ingredient.unit)}
                      </p>
                    </div>
                    <p className={cn('mt-0.5 text-[11.5px] leading-snug', status.text)}>
                      {ingredientDetail(ingredient)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {recipe.steps.length > 0 && (
          <div>
            <h3 className="text-[13px] font-bold text-ink">Preparación</h3>
            <div className="mt-2 space-y-3">
              {recipe.steps.map((step, index) => (
                <div key={index} className="flex gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700">
                    {index + 1}
                  </span>
                  <p className="pt-0.5 text-[12.5px] leading-relaxed text-ink/85">{step}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {recipe.notes && (
          <div className="rounded-2xl bg-brand-50 px-3.5 py-3 text-[12px] leading-relaxed text-brand-700">
            <strong>Notas: </strong>
            {recipe.notes}
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-[#FBEDE8] px-3 py-2 text-[12.5px] font-semibold text-[#A85333]">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

// ── Página ──────────────────────────────────────────────────────────────────

function RecipeCard({
  recipe,
  onOpen,
  onEdit,
  onMissingClick,
}: {
  recipe: CookbookRecipe;
  onOpen: () => void;
  onEdit: () => void;
  onMissingClick: () => void;
}) {
  const meta = cookbookCategoryMeta(recipe.category);
  return (
    <article className="card flex flex-col p-5">
      <button type="button" onClick={onOpen} className="flex-1 cursor-pointer text-left outline-none transition hover:opacity-90">
        <div className="flex items-start justify-between gap-3">
          <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl text-2xl', meta.bg)}>
            {meta.emoji}
          </span>
          {recipe.ready ? (
            recipe.checkCount > 0 ? (
              <Badge tone="info">Listo · revisa cantidades</Badge>
            ) : (
              <Badge tone="good">
                <CheckCircle2 className="h-3 w-3" /> Puedes cocinarlo
              </Badge>
            )
          ) : (
            <Badge tone="warn">
              {recipe.missingCount === 1 ? 'Falta 1 ingrediente' : `Faltan ${recipe.missingCount}`}
            </Badge>
          )}
        </div>

        <h2 className="mt-3 font-display text-[22px] leading-tight text-ink">{recipe.name}</h2>
        {recipe.description && (
          <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
            {recipe.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone="brand">
            <Users className="h-3 w-3" /> Para {recipe.servings}{' '}
            {recipe.servings === 1 ? 'persona' : 'personas'}
          </Badge>
          <Badge tone="neutral">
            <Clock className="h-3 w-3" /> {recipe.minutes} min
          </Badge>
          <Badge tone="neutral">
            {recipe.ingredients.length}{' '}
            {recipe.ingredients.length === 1 ? 'ingrediente' : 'ingredientes'}
          </Badge>
        </div>

        {recipe.missingCount > 0 ? (
          <div className="mt-3 rounded-2xl bg-amber-100/60 px-3.5 py-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wide text-amber-600">
              Te falta
            </p>
            <p className="mt-1 text-[12px] font-semibold leading-relaxed text-amber-700">
              {recipe.missing.slice(0, 3).map(formatMissing).join(' · ')}
              {recipe.missing.length > 3 ? ` · +${recipe.missing.length - 3} más` : ''}
            </p>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E4F3E9] px-3.5 py-3 text-[12px] font-semibold text-[#2C7A4B]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {recipe.checkCount > 0
              ? 'Tienes todo lo necesario; revisa las cantidades'
              : 'Tienes todo lo necesario en la despensa'}
          </div>
        )}
      </button>

      <div className="mt-4 flex gap-2">
        <Button variant="secondary" size="sm" className="flex-1" onClick={onOpen}>
          <BookOpen className="h-4 w-4" /> Ver receta
        </Button>
        {recipe.missingCount > 0 && (
          <Button variant="soft" size="sm" onClick={onMissingClick}>
            ¿Qué falta?
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Editar ${recipe.name}`}>
          <Pencil className="h-4 w-4" />
        </Button>
      </div>
    </article>
  );
}

export default function Cookbook() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'ready' | 'missing'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CookbookRecipe | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['cookbook'],
    queryFn: () => api.cookbook(),
    staleTime: 0,
  });

  const filtered = useMemo(() => {
    const recipes = data?.recipes ?? [];
    const term = search.trim().toLowerCase();
    return recipes
      .filter((recipe) => {
        if (filter === 'ready') return recipe.ready;
        if (filter === 'missing') return !recipe.ready;
        return true;
      })
      .filter((recipe) => {
        if (!term) return true;
        return (
          recipe.name.toLowerCase().includes(term) ||
          recipe.description.toLowerCase().includes(term) ||
          recipe.categoryLabel.toLowerCase().includes(term) ||
          recipe.ingredientNames.some((name) => name.toLowerCase().includes(term))
        );
      });
  }, [data, filter, search]);

  if (isLoading || !data) return <PageLoader />;

  const selected = selectedId ? data.recipes.find((recipe) => recipe.id === selectedId) ?? null : null;
  const summary = data.summary;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Recetario</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Tus platillos de casa, con lo que hay hoy en la despensa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/recetas">
            <Button variant="secondary" className="shrink-0">
              <Sparkles className="h-4 w-4" /> Recetas con IA
            </Button>
          </Link>
          <Button onClick={() => setFormOpen(true)} className="shrink-0">
            <Plus className="h-4 w-4" /> Nuevo platillo
          </Button>
        </div>
      </div>

      {data.recipes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="Tu recetario está vacío"
            description="Agrega tus platillos con sus ingredientes y cantidades para dos personas. Cuando los busques, la app te dirá qué tienes en la despensa y qué te falta."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setFormOpen(true)}>
                  <Plus className="h-4 w-4" /> Crear primer platillo
                </Button>
                <Link to="/recetas">
                  <Button variant="secondary">
                    <Sparkles className="h-4 w-4" /> Ideas con IA
                  </Button>
                </Link>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2.5">
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Platillos</p>
              <p className="mt-1.5 font-display text-[27px] leading-none">{summary.total}</p>
            </Card>
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Puedes cocinar</p>
              <p className="mt-1.5 font-display text-[27px] leading-none text-brand-600">
                {summary.ready}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Les falta algo</p>
              <p className="mt-1.5 font-display text-[27px] leading-none text-amber-600">
                {summary.missing}
              </p>
            </Card>
          </section>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative sm:w-[280px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/70" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar platillo o ingrediente"
                className="h-10 bg-white pl-9 text-[13px]"
              />
            </div>
            <SegmentedControl
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'ready', label: 'Puedo cocinar' },
                { value: 'missing', label: 'Falta algo' },
              ]}
              className="sm:w-auto"
            />
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search className="h-6 w-6" />}
                title="No encontramos platillos"
                description="Prueba con otro nombre o ingrediente, o quita los filtros."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch('');
                      setFilter('all');
                    }}
                  >
                    Quitar filtros
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <p className="px-1 text-[11.5px] text-muted">
                {filtered.length} {filtered.length === 1 ? 'platillo' : 'platillos'} · la
                disponibilidad se calcula con tu despensa actual
              </p>
              <div className="grid gap-4 lg:grid-cols-2">
                {filtered.map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    onOpen={() => setSelectedId(recipe.id)}
                    onEdit={() => setEditing(recipe)}
                    onMissingClick={() => setSelectedId(recipe.id)}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <BookOpen className="h-5 w-5" />
        </span>
        <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-muted">
          Comparamos cada ingrediente con tu despensa por nombre y convertimos unidades compatibles
          (kg ↔ g, L ↔ ml, docena ↔ piezas). Si la unidad no se puede convertir, te pedimos revisar la
          cantidad. Las cantidades se guardan tal como las escribes, para dos personas.
        </p>
      </Card>

      {formOpen && (
        <RecipeFormModal
          recipe={null}
          onClose={() => setFormOpen(false)}
          onSaved={(id) => setSelectedId(id)}
        />
      )}
      {editing && (
        <RecipeFormModal
          recipe={editing}
          onClose={() => setEditing(null)}
          onSaved={(id) => setSelectedId(id)}
        />
      )}
      {selected && (
        <RecipeDetailModal
          recipe={selected}
          onClose={() => setSelectedId(null)}
          onEdit={(recipe) => {
            setSelectedId(null);
            setEditing(recipe);
          }}
        />
      )}
    </div>
  );
}

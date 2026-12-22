import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  ChefHat,
  Clock,
  Loader2,
  Package,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Users,
  Check,
  Info,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { cn, money } from '../lib/format';
import type { Recipe } from '../lib/types';
import { Badge, Button, Card, EmptyState, PageLoader, useToast } from '../components/ui';

const loadingTips = [
  'Revisando lo que hay en tu despensa…',
  'Buscando combinaciones que sí funcionen…',
  'Ajustando porciones para dos…',
  'Escribiendo los pasos, sin complicaciones…',
  'Pensando en no desperdiciar nada…',
];

function RecipeCard({ recipe }: { recipe: Recipe }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[21px] leading-tight text-ink">{recipe.title}</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{recipe.description}</p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <ChefHat className="h-5 w-5" />
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone="brand">
            <Clock className="h-3 w-3" /> {recipe.minutes} min
          </Badge>
          <Badge tone="neutral">
            <Users className="h-3 w-3" /> {recipe.servings} porciones
          </Badge>
          {recipe.missing.length > 0 ? (
            <Badge tone="amber">Faltan {recipe.missing.length}</Badge>
          ) : (
            <Badge tone="good">
              <Check className="h-3 w-3" /> Todo en casa
            </Badge>
          )}
        </div>

        <div className="mt-4">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Ingredientes</p>
          <ul className="mt-2 space-y-1.5">
            {recipe.ingredients.slice(0, expanded ? 30 : 6).map((ingredient, index) => (
              <li key={`${ingredient.name}-${index}`} className="flex items-start gap-2 text-[12.5px]">
                <span
                  className={cn(
                    'mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[8px] font-bold',
                    ingredient.inPantry
                      ? 'bg-brand-100 text-brand-700'
                      : 'bg-amber-100 text-amber-600',
                  )}
                >
                  {ingredient.inPantry ? '✓' : '+'}
                </span>
                <span className={cn('flex-1', ingredient.inPantry ? 'text-ink/85' : 'text-muted')}>
                  {ingredient.name}
                  <span className="text-muted/80"> · {ingredient.quantity}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {recipe.missing.length > 0 && (
          <div className="mt-4 rounded-2xl bg-amber-100/60 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-amber-600">
              <ShoppingBasket className="h-3.5 w-3.5" /> Para completar
            </p>
            <p className="mt-1 text-[12px] font-medium leading-relaxed text-amber-600">
              {recipe.missing.join(' · ')}
            </p>
          </div>
        )}
      </div>

      <div className="mt-auto border-t border-line/60 px-5 py-3.5">
        <button
          onClick={() => setExpanded((value) => !value)}
          className="flex w-full items-center justify-between text-[12.5px] font-bold text-brand-600"
        >
          {expanded ? 'Ocultar preparación' : `Ver preparación (${recipe.steps.length} pasos)`}
          <ArrowRight
            className={cn('h-4 w-4 transition-transform', expanded ? '-rotate-90' : 'rotate-90')}
          />
        </button>

        {expanded && (
          <div className="mt-4 space-y-3 animate-fade-up">
            {recipe.steps.map((step, index) => (
              <div key={index} className="flex gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cream-100 text-[11px] font-bold text-ink">
                  {index + 1}
                </span>
                <p className="pt-0.5 text-[12.5px] leading-relaxed text-ink/85">{step}</p>
              </div>
            ))}
            {recipe.tip && (
              <div className="rounded-xl bg-brand-50 px-3 py-2.5 text-[12px] leading-relaxed text-brand-700">
                <strong>Tip: </strong>
                {recipe.tip}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function Recipes() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [tipIndex, setTipIndex] = useState(0);

  const { data, isLoading } = useQuery({ queryKey: ['recipes'], queryFn: api.recipes });
  const pantryQuery = useQuery({ queryKey: ['inventory'], queryFn: api.inventory });

  const generate = useMutation({
    mutationFn: () => api.generateRecipes(Boolean(data?.recipes.length)),
    onSuccess: (response) => {
      queryClient.setQueryData(['recipes'], response);
      setTipIndex(0);
      toast(
        response.cached
          ? 'Estas recetas ya estaban listas para tu despensa.'
          : 'Recetas nuevas listas para cocinar.',
      );
    },
    onError: (err) => {
      toast(err instanceof ApiError ? err.message : 'No pudimos generar recetas.', 'error');
    },
  });

  useEffect(() => {
    if (!generate.isPending) return;
    const timer = window.setInterval(
      () => setTipIndex((index) => (index + 1) % loadingTips.length),
      2600,
    );
    return () => window.clearInterval(timer);
  }, [generate.isPending]);

  const recipes = data?.recipes ?? [];
  const aiEnabled = data?.aiEnabled ?? true;
  const pantryItems = pantryQuery.data?.items.filter((item) => item.isFood) ?? [];
  const pantryValue = pantryItems.reduce((sum, item) => sum + item.value, 0);

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight">Recetas</h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Cocina con lo que hay en casa y gasta menos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/recetario">
            <Button variant="secondary" className="shrink-0">
              <BookOpen className="h-4 w-4" /> Mi recetario
            </Button>
          </Link>
          {aiEnabled && (
            <Button
              onClick={() => generate.mutate()}
              loading={generate.isPending}
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4" />
              {recipes.length > 0 ? 'Generar otras' : 'Generar recetas'}
            </Button>
          )}
        </div>
      </div>

      {!aiEnabled && (
        <Card className="flex items-start gap-3 border-amber-400/30 bg-amber-100/50 p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="text-[13px] font-bold text-amber-600">La IA no está configurada</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-amber-600/90">
              Para generar recetas con tu despensa agrega <code className="rounded bg-white/60 px-1">AI_API_KEY</code>{' '}
              en el servidor. La app funciona igual para compras, despensa y estadísticas.
            </p>
            <Link to="/ajustes" className="mt-2 inline-block text-[12px] font-bold text-amber-700 underline">
              Ver ajustes
            </Link>
          </div>
        </Card>
      )}

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Package className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-ink">
            {pantryItems.length} {pantryItems.length === 1 ? 'ingrediente' : 'ingredientes'} disponibles
          </p>
          <p className="text-[11.5px] text-muted">
            {pantryValue > 0 ? `Valor aproximado ${money(pantryValue)} · ` : ''}
            {pantryQuery.data?.lowStock
              ? `${pantryQuery.data.lowStock} por acabarse`
              : 'Despensa al día'}
          </p>
        </div>
        <Link to="/despensa">
          <Button size="sm" variant="secondary">
            <Package className="h-4 w-4" /> Ver despensa
          </Button>
        </Link>
      </Card>

      {generate.isPending ? (
        <Card className="overflow-hidden">
          <div className="relative flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="grain pointer-events-none absolute inset-0 opacity-20" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50">
              <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
            </div>
            <h2 className="relative mt-4 font-display text-[24px] leading-tight">
              Cocinando ideas para los dos
            </h2>
            <p className="relative mt-2 min-h-[20px] text-[13px] font-medium text-muted">
              {loadingTips[tipIndex]}
            </p>
            <p className="relative mt-1 text-[11px] text-muted/70">
              Puede tardar entre 10 y 30 segundos
            </p>
          </div>
        </Card>
      ) : recipes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ChefHat className="h-6 w-6" />}
            title="Aún no hay recetas"
            description={
              pantryItems.length === 0
                ? 'Primero agrega productos de comida a tu despensa. Con eso podemos proponerte recetas.'
                : 'Genera recetas con los ingredientes que tienes ahora. Sin ir a comprar de más.'
            }
            action={
              pantryItems.length === 0 ? (
                <Link to="/despensa">
                  <Button>
                    <Package className="h-4 w-4" /> Llenar despensa
                  </Button>
                </Link>
              ) : aiEnabled ? (
                <Button onClick={() => generate.mutate()}>
                  <Sparkles className="h-4 w-4" /> Generar recetas
                </Button>
              ) : (
                <Link to="/ajustes">
                  <Button variant="secondary">
                    <Info className="h-4 w-4" /> Configurar IA
                  </Button>
                </Link>
              )
            }
          />
        </Card>
      ) : (
        <>
          {data?.generatedAt && (
            <p className="px-1 text-[11.5px] text-muted">
              {data.stale
                ? 'La despensa cambió desde que se generaron estas recetas · '
                : 'Generadas con tu despensa actual · '}
              {new Intl.DateTimeFormat('es-MX', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(data.generatedAt))}
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            {recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
          <Card className="flex flex-wrap items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <RefreshCw className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-ink">¿Cambió tu despensa?</p>
              <p className="text-[11.5px] text-muted">Genera recetas nuevas con lo que hay ahora.</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => generate.mutate()} loading={generate.isPending}>
              <Sparkles className="h-4 w-4" /> Actualizar
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}

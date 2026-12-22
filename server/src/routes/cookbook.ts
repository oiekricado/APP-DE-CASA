import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth } from '../auth';
import {
  COOKBOOK_CATEGORY_LABELS,
  HttpError,
  newId,
  normalizeCookbookCategory,
  normalizeName,
  normalizeUnit,
  nowIso,
  round2,
} from '../util';

export const cookbookRouter = Router();
cookbookRouter.use(requireAuth);

// ── Unidades y disponibilidad ───────────────────────────────────────────────

const UNIT_FACTORS: Record<string, { family: string; factor: number }> = {
  g: { family: 'weight', factor: 1 },
  kg: { family: 'weight', factor: 1000 },
  ml: { family: 'volume', factor: 1 },
  L: { family: 'volume', factor: 1000 },
  pza: { family: 'count', factor: 1 },
  docena: { family: 'count', factor: 12 },
};

function unitInfo(unit: string): { family: string; factor: number } {
  return UNIT_FACTORS[unit] ?? { family: `unit:${unit}`, factor: 1 };
}

interface InventoryRow {
  id: string;
  normalized: string;
  name: string;
  unit: string;
  quantity: number;
}

interface RecipeRow {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  category: string;
  servings: number;
  minutes: number;
  steps: string;
  notes: string;
  created_at: string;
  updated_at: string;
  creator_name: string | null;
}

interface IngredientRow {
  id: string;
  recipe_id: string;
  name: string;
  normalized: string;
  quantity: number;
  unit: string;
  sort_order: number;
}

type IngredientStatus = 'ok' | 'low' | 'missing' | 'check';

interface Availability {
  status: IngredientStatus;
  available: number | null;
  missingAmount: number;
  inventoryId: string | null;
  inventoryName: string | null;
  inventoryUnit: string | null;
  inventoryQuantity: number | null;
}

function tokenMatch(ingredientNormalized: string, inventoryNormalized: string): boolean {
  const need = ingredientNormalized.split(' ').filter(Boolean);
  const have = inventoryNormalized.split(' ').filter(Boolean);
  if (need.length === 0) return false;
  return need.every((token) => have.includes(token));
}

/**
 * Busca el producto de la despensa que corresponde a un ingrediente.
 * Primero coincidencia exacta; si no, todas las palabras del ingrediente
 * deben aparecer en el nombre del producto (ej. "jitomate" → "Jitomate saladet").
 */
function findInventory(normalized: string, inventory: InventoryRow[]): InventoryRow | null {
  const exact = inventory.find((row) => row.normalized === normalized && row.quantity > 0);
  if (exact) return exact;

  let best: { row: InventoryRow; extra: number } | null = null;
  const needTokens = normalized.split(' ').filter(Boolean).length;
  for (const row of inventory) {
    if (row.quantity <= 0 || row.normalized === normalized) continue;
    if (!tokenMatch(normalized, row.normalized)) continue;
    const extra = row.normalized.split(' ').filter(Boolean).length - needTokens;
    if (!best || extra < best.extra || (extra === best.extra && row.quantity > best.row.quantity)) {
      best = { row, extra };
    }
  }
  if (best) return best.row;

  return inventory.find((row) => row.normalized === normalized) ?? null;
}

function computeAvailability(
  ingredient: { normalized: string; quantity: number; unit: string },
  inventory: InventoryRow[],
): Availability {
  const stock = findInventory(ingredient.normalized, inventory);
  if (!stock) {
    return {
      status: 'missing',
      available: 0,
      missingAmount: ingredient.quantity,
      inventoryId: null,
      inventoryName: null,
      inventoryUnit: null,
      inventoryQuantity: null,
    };
  }

  const base = {
    inventoryId: stock.id,
    inventoryName: stock.name,
    inventoryUnit: stock.unit,
    inventoryQuantity: round2(stock.quantity),
  };
  const needInfo = unitInfo(ingredient.unit);
  const stockInfo = unitInfo(stock.unit);

  if (needInfo.family === stockInfo.family) {
    const availableInNeedUnit = (stock.quantity * stockInfo.factor) / needInfo.factor;
    const available = round2(availableInNeedUnit);
    if (stock.quantity > 0 && availableInNeedUnit + 1e-9 >= ingredient.quantity) {
      return { ...base, status: 'ok', available, missingAmount: 0 };
    }
    if (stock.quantity <= 0) {
      return { ...base, status: 'missing', available: 0, missingAmount: ingredient.quantity };
    }
    return {
      ...base,
      status: 'low',
      available,
      missingAmount: round2(Math.max(0, ingredient.quantity - availableInNeedUnit)),
    };
  }

  // Unidades que no se pueden convertir (ej. receta pide ml y la despensa cuenta piezas).
  if (stock.quantity > 0) {
    return { ...base, status: 'check', available: null, missingAmount: 0 };
  }
  return { ...base, status: 'missing', available: 0, missingAmount: ingredient.quantity };
}

function parseSteps(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function computeRecipes() {
  const recipeRows = db
    .prepare(
      `SELECT r.*, u.name AS creator_name
       FROM cookbook_recipes r LEFT JOIN users u ON u.id = r.user_id
       ORDER BY r.updated_at DESC, r.created_at DESC`,
    )
    .all() as RecipeRow[];
  const ingredientRows = db
    .prepare('SELECT * FROM cookbook_ingredients ORDER BY sort_order ASC, rowid ASC')
    .all() as IngredientRow[];
  const inventory = db
    .prepare('SELECT id, normalized, name, unit, quantity FROM inventory')
    .all() as InventoryRow[];

  const byRecipe = new Map<string, IngredientRow[]>();
  for (const row of ingredientRows) {
    const list = byRecipe.get(row.recipe_id) ?? [];
    list.push(row);
    byRecipe.set(row.recipe_id, list);
  }

  return recipeRows.map((row) => {
    const ingredients = (byRecipe.get(row.id) ?? []).map((ingredient) => ({
      id: ingredient.id,
      name: ingredient.name,
      normalized: ingredient.normalized,
      quantity: ingredient.quantity,
      unit: ingredient.unit,
      ...computeAvailability(ingredient, inventory),
    }));

    const missing = ingredients
      .filter((ingredient) => ingredient.status === 'missing' || ingredient.status === 'low')
      .map((ingredient) => ({
        name: ingredient.name,
        quantity: ingredient.quantity,
        unit: ingredient.unit,
        missingAmount: ingredient.missingAmount,
        status: ingredient.status,
      }));

    const checkIngredients = ingredients
      .filter((ingredient) => ingredient.status === 'check')
      .map((ingredient) => ({
        name: ingredient.name,
        quantity: ingredient.quantity,
        unit: ingredient.unit,
        inventoryName: ingredient.inventoryName,
        inventoryUnit: ingredient.inventoryUnit,
        inventoryQuantity: ingredient.inventoryQuantity,
      }));

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category,
      categoryLabel: COOKBOOK_CATEGORY_LABELS[row.category] ?? row.category,
      servings: row.servings,
      minutes: row.minutes,
      ingredients,
      steps: parseSteps(row.steps),
      notes: row.notes,
      ready: missing.length === 0,
      missingCount: missing.length,
      checkCount: checkIngredients.length,
      missing,
      checkIngredients,
      ingredientNames: ingredients.map((ingredient) => ingredient.name),
      createdByName: row.creator_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

// ── Validación ──────────────────────────────────────────────────────────────

const ingredientSchema = z.object({
  name: z.string().trim().min(1, 'Cada ingrediente necesita nombre').max(100),
  quantity: z.coerce
    .number({ invalid_type_error: 'Cantidad inválida' })
    .positive('La cantidad de cada ingrediente debe ser mayor a cero')
    .max(100000),
  unit: z.string().optional(),
});

const recipeSchema = z.object({
  name: z.string().trim().min(1, 'Ponle nombre al platillo').max(100),
  description: z.string().max(600).optional(),
  category: z.string().optional(),
  servings: z.coerce.number().int().min(1, 'Mínimo 1 porción').max(12, 'Máximo 12 porciones').optional(),
  minutes: z.coerce.number().int().min(0).max(1440).optional(),
  ingredients: z.array(ingredientSchema).min(1, 'Agrega al menos un ingrediente').max(60),
  steps: z.array(z.string().max(400)).max(30).optional(),
  notes: z.string().max(1000).optional(),
});

type IngredientInput = z.infer<typeof ingredientSchema>;

function prepareIngredients(list: IngredientInput[]) {
  return list.map((ingredient, index) => {
    const normalized = normalizeName(ingredient.name);
    if (!normalized) {
      throw new HttpError(400, `El ingrediente "${ingredient.name}" no es válido`);
    }
    return {
      name: ingredient.name.trim(),
      normalized,
      quantity: round2(ingredient.quantity),
      unit: normalizeUnit(ingredient.unit),
      sortOrder: index,
    };
  });
}

function cleanSteps(steps: string[] | undefined): string[] {
  return (steps ?? [])
    .map((step) => step.replace(/^\s*\d+\s*[.)\-:]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 30);
}

function insertIngredients(recipeId: string, ingredients: ReturnType<typeof prepareIngredients>) {
  const insert = db.prepare(
    `INSERT INTO cookbook_ingredients (id, recipe_id, name, normalized, quantity, unit, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const ingredient of ingredients) {
    insert.run(
      newId(),
      recipeId,
      ingredient.name,
      ingredient.normalized,
      ingredient.quantity,
      ingredient.unit,
      ingredient.sortOrder,
    );
  }
}

// ── Rutas ───────────────────────────────────────────────────────────────────

cookbookRouter.get('/', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const all = computeRecipes();
  const readyCount = all.filter((recipe) => recipe.ready).length;

  const recipes = q
    ? all.filter(
        (recipe) =>
          recipe.name.toLowerCase().includes(q) ||
          recipe.description.toLowerCase().includes(q) ||
          recipe.categoryLabel.toLowerCase().includes(q) ||
          recipe.ingredientNames.some((name) => name.toLowerCase().includes(q)),
      )
    : all;

  res.json({
    recipes,
    summary: { total: all.length, ready: readyCount, missing: all.length - readyCount },
  });
});

cookbookRouter.get('/:id', (req, res) => {
  const recipe = computeRecipes().find((item) => item.id === req.params.id);
  if (!recipe) throw new HttpError(404, 'Platillo no encontrado');
  res.json({ recipe });
});

cookbookRouter.post('/', (req, res) => {
  const result = recipeSchema.safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  const ingredients = prepareIngredients(body.ingredients);
  const id = newId();
  const now = nowIso();

  const create = db.transaction(() => {
    db.prepare(
      `INSERT INTO cookbook_recipes (id, user_id, name, description, category, servings, minutes, steps, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user!.id,
      body.name,
      body.description?.trim() ?? '',
      normalizeCookbookCategory(body.category),
      body.servings ?? 2,
      body.minutes ?? 30,
      JSON.stringify(cleanSteps(body.steps)),
      body.notes?.trim() ?? '',
      now,
      now,
    );
    insertIngredients(id, ingredients);
  });
  create();

  res.status(201).json({ recipe: computeRecipes().find((item) => item.id === id) });
});

cookbookRouter.patch('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM cookbook_recipes WHERE id = ?').get(req.params.id) as
    | RecipeRow
    | undefined;
  if (!existing) throw new HttpError(404, 'Platillo no encontrado');

  const result = recipeSchema.partial().safeParse(req.body);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Datos inválidos');
  const body = result.data;
  if (body.ingredients && body.ingredients.length === 0) {
    throw new HttpError(400, 'Agrega al menos un ingrediente');
  }
  const ingredients = body.ingredients ? prepareIngredients(body.ingredients) : null;

  const update = db.transaction(() => {
    db.prepare(
      `UPDATE cookbook_recipes SET name = ?, description = ?, category = ?, servings = ?, minutes = ?,
         steps = ?, notes = ?, updated_at = ? WHERE id = ?`,
    ).run(
      body.name ?? existing.name,
      body.description !== undefined ? body.description.trim() : existing.description,
      body.category !== undefined ? normalizeCookbookCategory(body.category) : existing.category,
      body.servings ?? existing.servings,
      body.minutes ?? existing.minutes,
      body.steps !== undefined ? JSON.stringify(cleanSteps(body.steps)) : existing.steps,
      body.notes !== undefined ? body.notes.trim() : existing.notes,
      nowIso(),
      existing.id,
    );
    if (ingredients) {
      db.prepare('DELETE FROM cookbook_ingredients WHERE recipe_id = ?').run(existing.id);
      insertIngredients(existing.id, ingredients);
    }
  });
  update();

  res.json({ recipe: computeRecipes().find((item) => item.id === existing.id) });
});

cookbookRouter.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM cookbook_recipes WHERE id = ?').get(req.params.id);
  if (!existing) throw new HttpError(404, 'Platillo no encontrado');
  db.prepare('DELETE FROM cookbook_recipes WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

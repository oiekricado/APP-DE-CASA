import { Router } from 'express';
import { db } from '../db';
import { requireAuth } from '../auth';
import { aiEnabled } from '../env';
import { generateRecipes, type Recipe } from '../ai';
import { asyncHandler } from '../async';
import { sha256 } from '../password';
import { HttpError, newId, nowIso, round2 } from '../util';

export const recipesRouter = Router();
recipesRouter.use(requireAuth);

interface RecipeRow {
  id: string;
  title: string;
  description: string;
  minutes: number;
  servings: number;
  ingredients: string;
  steps: string;
  missing: string;
  tip: string;
  pantry_hash: string;
  created_at: string;
}

interface PantryItem {
  name: string;
  quantity: number;
  unit: string;
}

function pantryItems(): PantryItem[] {
  return db
    .prepare(
      `SELECT name, quantity, unit FROM inventory
       WHERE quantity > 0 AND is_food = 1
       ORDER BY quantity DESC, name ASC LIMIT 60`,
    )
    .all() as PantryItem[];
}

function hashPantry(pantry: PantryItem[]): string {
  return sha256(
    pantry
      .map((item) => `${item.name.toLowerCase()}:${round2(item.quantity)}:${item.unit}`)
      .sort()
      .join('|'),
  );
}

function serialize(row: RecipeRow): Recipe & { id: string; createdAt: string } {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    minutes: row.minutes,
    servings: row.servings,
    ingredients: JSON.parse(row.ingredients) as Recipe['ingredients'],
    steps: JSON.parse(row.steps) as string[],
    missing: JSON.parse(row.missing) as string[],
    tip: row.tip,
    createdAt: row.created_at,
  };
}

function latestBatch(rows: RecipeRow[]): RecipeRow[] {
  if (rows.length === 0) return [];
  const latest = rows[0].created_at;
  return rows.filter((row) => row.created_at === latest);
}

recipesRouter.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM recipes ORDER BY created_at DESC LIMIT 60')
    .all() as RecipeRow[];
  const batch = latestBatch(rows);
  const currentHash = hashPantry(pantryItems());
  res.json({
    recipes: batch.map(serialize),
    aiEnabled,
    stale: batch.length > 0 && batch[0].pantry_hash !== currentHash,
    generatedAt: batch[0]?.created_at ?? null,
  });
});

recipesRouter.post('/generate', asyncHandler(async (req, res) => {
  if (!aiEnabled) {
    throw new HttpError(
      503,
      'Para generar recetas conecta una IA (AI_API_KEY) en las variables de entorno.',
      'ai_disabled',
    );
  }

  const pantry = pantryItems();

  if (pantry.length === 0) {
    throw new HttpError(400, 'Tu despensa está vacía. Agrega productos de comida para generar recetas.');
  }

  const pantryHash = hashPantry(pantry);

  const force = Boolean(req.body?.force);
  if (!force) {
    const rows = db
      .prepare('SELECT * FROM recipes WHERE pantry_hash = ? ORDER BY created_at DESC LIMIT 20')
      .all(pantryHash) as RecipeRow[];
    const batch = latestBatch(rows);
    if (batch.length > 0) {
      res.json({ recipes: batch.map(serialize), cached: true, generatedAt: batch[0].created_at });
      return;
    }
  }

  const recipes = await generateRecipes(pantry);
  if (recipes.length === 0) {
    throw new HttpError(502, 'La IA no devolvió recetas. Intenta de nuevo.', 'ai_empty');
  }

  const createdAt = nowIso();
  const insert = db.prepare(
    `INSERT INTO recipes (id, user_id, title, description, minutes, servings, ingredients, steps, missing, tip, pantry_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const save = db.transaction(() => {
    for (const recipe of recipes) {
      insert.run(
        newId(),
        req.user!.id,
        recipe.title,
        recipe.description,
        recipe.minutes,
        recipe.servings,
        JSON.stringify(recipe.ingredients),
        JSON.stringify(recipe.steps),
        JSON.stringify(recipe.missing),
        recipe.tip,
        pantryHash,
        createdAt,
      );
    }
  });
  save();

  const rows = db
    .prepare('SELECT * FROM recipes WHERE pantry_hash = ? AND created_at = ?')
    .all(pantryHash, createdAt) as RecipeRow[];

  res.json({ recipes: rows.map(serialize), cached: false, generatedAt: createdAt, pantry: pantry.length });
}));

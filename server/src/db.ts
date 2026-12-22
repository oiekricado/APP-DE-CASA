import Database from 'better-sqlite3';
import { env } from './env';
import { hashPassword } from './password';
import { isFoodCategory, newId, normalizeCategory, normalizeName, normalizeUnit, nowIso, round2 } from './util';

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#2f6b58',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  store TEXT NOT NULL,
  purchased_at TEXT NOT NULL,
  total REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'MXN',
  payment_method TEXT NOT NULL DEFAULT 'efectivo',
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  image_file TEXT,
  ai_raw TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  normalized TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'otros',
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'pza',
  unit_price REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  is_food INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  normalized TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'otros',
  unit TEXT NOT NULL DEFAULT 'pza',
  quantity REAL NOT NULL DEFAULT 0,
  is_food INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'purchase',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory_log (
  id TEXT PRIMARY KEY,
  inventory_id TEXT,
  normalized TEXT NOT NULL,
  name TEXT NOT NULL,
  delta REAL NOT NULL,
  unit TEXT NOT NULL,
  reason TEXT NOT NULL,
  user_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  minutes INTEGER NOT NULL DEFAULT 30,
  servings INTEGER NOT NULL DEFAULT 2,
  ingredients TEXT NOT NULL,
  steps TEXT NOT NULL,
  missing TEXT NOT NULL DEFAULT '[]',
  tip TEXT NOT NULL DEFAULT '',
  pantry_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS insights (
  id TEXT PRIMARY KEY,
  month TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS personal_expenses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  category TEXT NOT NULL DEFAULT 'otros',
  spent_at TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'efectivo',
  notes TEXT NOT NULL DEFAULT '',
  image_file TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '✈️',
  target_amount REAL NOT NULL,
  target_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_contributions (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  amount REAL NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  contributed_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_plans (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'otro',
  provider TEXT NOT NULL DEFAULT '',
  expected_amount REAL NOT NULL DEFAULT 0,
  due_day INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS service_payments (
  id TEXT PRIMARY KEY,
  service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  amount REAL NOT NULL,
  due_date TEXT NOT NULL,
  paid_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cookbook_recipes (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'comida',
  servings INTEGER NOT NULL DEFAULT 2,
  minutes INTEGER NOT NULL DEFAULT 30,
  steps TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cookbook_ingredients (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES cookbook_recipes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  normalized TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'pza',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchased_at);
CREATE INDEX IF NOT EXISTS idx_purchases_store ON purchases(store);
CREATE INDEX IF NOT EXISTS idx_items_purchase ON items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_items_normalized ON items(normalized);
CREATE INDEX IF NOT EXISTS idx_inventory_category ON inventory(category);
CREATE INDEX IF NOT EXISTS idx_sessions_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_personal_date ON personal_expenses(spent_at);
CREATE INDEX IF NOT EXISTS idx_personal_user ON personal_expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_contributions_goal ON goal_contributions(goal_id);
CREATE INDEX IF NOT EXISTS idx_goal_plans_goal ON goal_plans(goal_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_service_payment_period ON service_payments(service_id, period);
CREATE INDEX IF NOT EXISTS idx_cookbook_ingredients_recipe ON cookbook_ingredients(recipe_id);
CREATE INDEX IF NOT EXISTS idx_cookbook_ingredients_normalized ON cookbook_ingredients(normalized);
`;

export const db = new Database(env.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(schema);

// Migraciones ligeras para bases que ya existían.
const personalColumns = db.prepare('PRAGMA table_info(personal_expenses)').all() as {
  name: string;
}[];
if (!personalColumns.some((column) => column.name === 'image_file')) {
  db.exec('ALTER TABLE personal_expenses ADD COLUMN image_file TEXT');
}

export function getSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

function seed(): void {
  const insertUser = db.prepare(`
    INSERT INTO users (id, email, name, password_hash, color, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash
  `);

  let users = env.users;
  if (users.length === 0) {
    users = [
      {
        name: 'Casa',
        email: 'casa@casa.local',
        password: 'casa1234',
        color: '#2f6b58',
      },
    ];
    console.warn(
      '[casa] No hay USER1_EMAIL/USER1_PASSWORD configurados. Usuario temporal: casa@casa.local / casa1234',
    );
  }

  const insert = db.transaction(() => {
    for (const user of users) {
      insertUser.run(newId(), user.email, user.name, hashPassword(user.password), user.color, nowIso());
    }
  });
  insert();

  if (getSetting('monthly_budget') === '') {
    setSetting('monthly_budget', String(env.monthlyBudget));
  }
  if (getSetting('currency') === '') {
    setSetting('currency', env.currency);
  }
  if (getSetting('household_name') === '') {
    setSetting('household_name', 'Nuestra casa');
  }
}
seed();

interface InventoryMove {
  name: string;
  category: string;
  unit: string;
  isFood: boolean;
  delta: number;
  reason: string;
  userId?: string | null;
}

/** Suma o resta existencias en la despensa, sin bajar de cero. */
export function moveInventory(move: InventoryMove): void {
  const normalized = normalizeName(move.name);
  if (!normalized) return;
  const category = normalizeCategory(move.category);
  const unit = normalizeUnit(move.unit);
  const isFood = move.isFood ?? isFoodCategory(category);
  const existing = db
    .prepare('SELECT * FROM inventory WHERE normalized = ?')
    .get(normalized) as
    | {
        id: string;
        quantity: number;
        name: string;
        unit: string;
      }
    | undefined;

  if (!existing && move.delta <= 0) return;

  const id = existing?.id ?? newId();
  const nextQuantity = Math.max(0, round2((existing?.quantity ?? 0) + move.delta));

  if (existing) {
    db.prepare(
      'UPDATE inventory SET quantity = ?, name = ?, category = ?, unit = ?, is_food = ?, updated_at = ? WHERE id = ?',
    ).run(nextQuantity, move.name.trim(), category, unit, isFood ? 1 : 0, nowIso(), id);
  } else {
    db.prepare(
      'INSERT INTO inventory (id, normalized, name, category, unit, quantity, is_food, source, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(
      id,
      normalized,
      move.name.trim(),
      category,
      unit,
      nextQuantity,
      isFood ? 1 : 0,
      move.reason === 'manual' ? 'manual' : 'purchase',
      nowIso(),
    );
  }

  db.prepare(
    'INSERT INTO inventory_log (id, inventory_id, normalized, name, delta, unit, reason, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(newId(), id, normalized, move.name.trim(), move.delta, unit, move.reason, move.userId ?? null, nowIso());
}

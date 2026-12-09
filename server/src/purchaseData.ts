import fs from 'node:fs';
import path from 'node:path';
import { db, moveInventory } from './db';
import { env } from './env';
import { HttpError, isFoodCategory, newId, normalizeCategory, normalizeName, normalizeUnit, nowIso, round2 } from './util';

export interface ItemRow {
  id: string;
  purchase_id: string;
  name: string;
  normalized: string;
  category: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total: number;
  is_food: number;
  sort_order: number;
}

export interface ItemInput {
  name: string;
  category?: string;
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  total?: number;
  isFood?: boolean;
}

export interface PurchaseRow {
  id: string;
  user_id: string;
  store: string;
  purchased_at: string;
  total: number;
  currency: string;
  payment_method: string;
  notes: string;
  source: string;
  image_file: string | null;
  ai_raw: string | null;
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_color?: string;
}

export interface Item {
  id: string;
  name: string;
  normalized: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  isFood: boolean;
}

export interface Purchase {
  id: string;
  userId: string;
  store: string;
  purchasedAt: string;
  total: number;
  currency: string;
  paymentMethod: string;
  notes: string;
  source: string;
  imageUrl: string | null;
  items: Item[];
  itemsCount: number;
  createdAt: string;
  updatedAt: string;
  userName?: string;
  userColor?: string;
}

export function normalizeItemInput(input: ItemInput, index: number): Omit<ItemRow, 'id' | 'purchase_id'> {
  const name = String(input.name ?? '').trim().slice(0, 140);
  if (!name) throw new HttpError(400, 'Cada producto necesita un nombre.');
  const category = normalizeCategory(input.category);
  const quantity = Math.max(0.001, round2(Number(input.quantity) || 1));
  const unit = normalizeUnit(input.unit);
  let total = round2(Math.max(0, Number(input.total) || 0));
  let unitPrice = round2(Math.max(0, Number(input.unitPrice) || 0));
  if (!total && unitPrice) total = round2(unitPrice * quantity);
  if (!unitPrice && total) unitPrice = round2(total / quantity);
  const isFood = typeof input.isFood === 'boolean' ? input.isFood : isFoodCategory(category);
  return {
    name,
    normalized: normalizeName(name),
    category,
    quantity,
    unit,
    unit_price: unitPrice,
    total,
    is_food: isFood ? 1 : 0,
    sort_order: index,
  };
}

export function saveTicketImage(purchaseId: string, dataUrl: string): string {
  const match = /^data:(image\/(jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) throw new HttpError(400, 'La foto del ticket no tiene un formato válido.');
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const ext = mime.split('/')[1];
  const buffer = Buffer.from(match[3].replace(/\s/g, ''), 'base64');
  if (buffer.length > 9 * 1024 * 1024) {
    throw new HttpError(413, 'La foto es muy pesada (máximo 9 MB).');
  }
  const fileName = `${purchaseId}.${ext}`;
  fs.writeFileSync(path.join(env.ticketsDir, fileName), buffer);
  return fileName;
}

export function imageUrlFor(fileName: string | null): string | null {
  return fileName ? `/api/tickets/${fileName}` : null;
}

export function removeTicketImage(fileName: string | null | undefined): void {
  if (!fileName) return;
  const full = path.join(env.ticketsDir, path.basename(fileName));
  if (fs.existsSync(full)) fs.rmSync(full, { force: true });
}

export function rowToItem(row: ItemRow): Item {
  return {
    id: row.id,
    name: row.name,
    normalized: row.normalized,
    category: row.category,
    quantity: row.quantity,
    unit: row.unit,
    unitPrice: row.unit_price,
    total: row.total,
    isFood: Boolean(row.is_food),
  };
}

export function rowToPurchase(row: PurchaseRow, items: Item[]): Purchase {
  return {
    id: row.id,
    userId: row.user_id,
    store: row.store,
    purchasedAt: row.purchased_at,
    total: row.total,
    currency: row.currency,
    paymentMethod: row.payment_method,
    notes: row.notes,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    userName: row.user_name,
    userColor: row.user_color,
    imageUrl: imageUrlFor(row.image_file),
    items,
    itemsCount: items.length,
  };
}

export function itemsForPurchases(ids: string[]): Map<string, Item[]> {
  const map = new Map<string, Item[]>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM items WHERE purchase_id IN (${placeholders}) ORDER BY sort_order ASC, rowid ASC`)
    .all(...ids) as ItemRow[];
  for (const row of rows) {
    const list = map.get(row.purchase_id) ?? [];
    list.push(rowToItem(row));
    map.set(row.purchase_id, list);
  }
  return map;
}

export function replaceItems(purchaseId: string, items: ItemInput[]): void {
  const rows = items.map((item, index) => normalizeItemInput(item, index));
  const insert = db.prepare(`
    INSERT INTO items (id, purchase_id, name, normalized, category, quantity, unit, unit_price, total, is_food, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const row of rows) {
    insert.run(
      newId(),
      purchaseId,
      row.name,
      row.normalized,
      row.category,
      row.quantity,
      row.unit,
      row.unit_price,
      row.total,
      row.is_food,
      row.sort_order,
    );
  }
}

export function applyInventory(purchaseId: string, direction: 1 | -1, userId?: string | null): void {
  const rows = db.prepare('SELECT * FROM items WHERE purchase_id = ?').all(purchaseId) as ItemRow[];
  for (const row of rows) {
    moveInventory({
      name: row.name,
      category: row.category,
      unit: row.unit,
      isFood: Boolean(row.is_food),
      delta: direction * row.quantity,
      reason: direction === 1 ? 'compra' : 'ajuste',
      userId,
    });
  }
}

export function sumItems(items: { total: number }[]): number {
  return round2(items.reduce((sum, item) => sum + (Number(item.total) || 0), 0));
}

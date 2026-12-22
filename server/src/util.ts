import { randomUUID } from 'node:crypto';

export function newId(): string {
  return randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Fecha de hoy (YYYY-MM-DD) en la zona horaria del hogar. */
export function todayInMexico(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function currentMonth(): string {
  return todayInMexico().slice(0, 7);
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Normaliza un nombre de producto para agrupar historial: minúsculas, sin acentos ni signos. */
export function normalizeName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(pza|pz|pieza|piezas|paq|paquete|botella|bolsa|lata|charola|kilo|kg)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const CATEGORIES = [
  'despensa',
  'frutas-verduras',
  'carnes',
  'lacteos',
  'panaderia',
  'bebidas',
  'congelados',
  'limpieza',
  'higiene',
  'mascotas',
  'hogar',
  'otros',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  despensa: 'Despensa',
  'frutas-verduras': 'Frutas y verduras',
  carnes: 'Carnes y pescados',
  lacteos: 'Lácteos',
  panaderia: 'Panadería',
  bebidas: 'Bebidas',
  congelados: 'Congelados',
  limpieza: 'Limpieza',
  higiene: 'Higiene',
  mascotas: 'Mascotas',
  hogar: 'Hogar',
  otros: 'Otros',
};

const NON_FOOD: Category[] = ['limpieza', 'higiene', 'mascotas', 'hogar'];

export function normalizeCategory(raw: string | undefined | null): Category {
  if (!raw) return 'otros';
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-');
  if ((CATEGORIES as readonly string[]).includes(clean)) return clean as Category;
  const aliases: Record<string, Category> = {
    verduras: 'frutas-verduras',
    frutas: 'frutas-verduras',
    fruta: 'frutas-verduras',
    carne: 'carnes',
    pollo: 'carnes',
    pescado: 'carnes',
    lacteo: 'lacteos',
    leche: 'lacteos',
    lacteos: 'lacteos',
    pan: 'panaderia',
    bebida: 'bebidas',
    abarrotes: 'despensa',
    super: 'despensa',
    limpieza: 'limpieza',
    aseo: 'limpieza',
    personal: 'higiene',
    farmacia: 'higiene',
    perro: 'mascotas',
    gato: 'mascotas',
    casa: 'hogar',
  };
  return aliases[clean] ?? 'otros';
}

export function isFoodCategory(category: Category): boolean {
  return !NON_FOOD.includes(category);
}

export const UNITS = ['pza', 'kg', 'g', 'L', 'ml', 'paquete', 'docena'] as const;export function normalizeUnit(raw: string | undefined | null): string {
  const clean = (raw ?? '').trim().toLowerCase();
  const map: Record<string, string> = {
    pz: 'pza',
    pza: 'pza',
    pieza: 'pza',
    piezas: 'pza',
    unit: 'pza',
    unidad: 'pza',
    kilo: 'kg',
    kilos: 'kg',
    kilogramo: 'kg',
    gr: 'g',
    gramo: 'g',
    gramos: 'g',
    l: 'L',
    lt: 'L',
    litro: 'L',
    litros: 'L',
    ml: 'ml',
    paq: 'paquete',
    paquete: 'paquete',
    docena: 'docena',
  };
  return map[clean] ?? (clean || 'pza');
}

export function parseMoney(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string') return 0;
  const cleaned = value.replace(/[^\d,.\-]/g, '').replace(/,/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  if (!year || !m) return month;
  return new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, m - 1, 1)));
}

export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function daysBetween(a: string, b: string): number {
  const start = new Date(`${a}T12:00:00Z`).getTime();
  const end = new Date(`${b}T12:00:00Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}

export const PERSONAL_CATEGORIES = [
  'comida-fuera',
  'transporte',
  'ropa',
  'salud',
  'belleza',
  'tecnologia',
  'suscripciones',
  'hobbies',
  'educacion',
  'regalos',
  'mascotas',
  'otros',
] as const;

export const PERSONAL_CATEGORY_LABELS: Record<string, string> = {
  'comida-fuera': 'Comida fuera',
  transporte: 'Transporte',
  ropa: 'Ropa',
  salud: 'Salud',
  belleza: 'Belleza',
  tecnologia: 'Tecnología',
  suscripciones: 'Suscripciones',
  hobbies: 'Hobbies',
  educacion: 'Educación',
  regalos: 'Regalos',
  mascotas: 'Mascotas',
  otros: 'Otros',
};

export function normalizePersonalCategory(raw: string | undefined | null): string {
  if (!raw) return 'otros';
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-');
  if ((PERSONAL_CATEGORIES as readonly string[]).includes(clean)) return clean;
  const aliases: Record<string, string> = {
    comida: 'comida-fuera',
    restaurante: 'comida-fuera',
    salidas: 'comida-fuera',
    uber: 'transporte',
    gasolina: 'transporte',
    transporte: 'transporte',
    ropa: 'ropa',
    salud: 'salud',
    farmacia: 'salud',
    belleza: 'belleza',
    tecnologia: 'tecnologia',
    tech: 'tecnologia',
    suscripcion: 'suscripciones',
    streaming: 'suscripciones',
    hobby: 'hobbies',
    educacion: 'educacion',
    cursos: 'educacion',
    regalo: 'regalos',
    mascota: 'mascotas',
  };
  return aliases[clean] ?? 'otros';
}

export const SERVICE_CATEGORIES = [
  'agua',
  'luz',
  'gas',
  'internet',
  'telefono',
  'streaming',
  'renta',
  'seguro',
  'mantenimiento',
  'otro',
] as const;

export const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  agua: 'Agua',
  luz: 'Luz',
  gas: 'Gas',
  internet: 'Internet',
  telefono: 'Teléfono',
  streaming: 'Streaming',
  renta: 'Renta',
  seguro: 'Seguro',
  mantenimiento: 'Mantenimiento',
  otro: 'Otro',
};

export function normalizeServiceCategory(raw: string | undefined | null): string {
  if (!raw) return 'otro';
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-');
  if ((SERVICE_CATEGORIES as readonly string[]).includes(clean)) return clean;
  const aliases: Record<string, string> = {
    electricidad: 'luz',
    cfe: 'luz',
    agua: 'agua',
    gas: 'gas',
    internet: 'internet',
    wifi: 'internet',
    teléfono: 'telefono',
    telefono: 'telefono',
    celular: 'telefono',
    streaming: 'streaming',
    netflix: 'streaming',
    spotify: 'streaming',
    renta: 'renta',
    alquiler: 'renta',
    seguro: 'seguro',
    mantenimiento: 'mantenimiento',
  };
  return aliases[clean] ?? 'otro';
}

export const COOKBOOK_CATEGORIES = [
  'desayuno',
  'comida',
  'cena',
  'postre',
  'snack',
  'bebida',
  'otro',
] as const;

export const COOKBOOK_CATEGORY_LABELS: Record<string, string> = {
  desayuno: 'Desayuno',
  comida: 'Comida',
  cena: 'Cena',
  postre: 'Postre',
  snack: 'Snack',
  bebida: 'Bebida',
  otro: 'Otro',
};

export function normalizeCookbookCategory(raw: string | undefined | null): string {
  if (!raw) return 'comida';
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-');
  if ((COOKBOOK_CATEGORIES as readonly string[]).includes(clean)) return clean;
  const aliases: Record<string, string> = {
    almuerzo: 'desayuno',
    brunch: 'desayuno',
    'plato-fuerte': 'comida',
    fuerte: 'comida',
    cena: 'cena',
    postres: 'postre',
    antojo: 'snack',
    botana: 'snack',
    bebidas: 'bebida',
    trago: 'bebida',
  };
  return aliases[clean] ?? 'otro';
}

export class HttpError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export const currencyCode = 'MXN';

export function money(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const needsCents = Math.abs(safe % 1) > 0.004;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: needsCents ? 2 : 0,
    maximumFractionDigits: needsCents ? 2 : 0,
  }).format(safe);
}

export function money2(value: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function compactMoney(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 10_000) return `$${Math.round(value / 1000)}k`;
  if (absolute >= 1000) return `$${(value / 1000).toFixed(1)}k`;
  return money(value);
}

export function axisMoney(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 1000) return `$${Math.round(value / 1000)}k`;
  return `$${Math.round(value)}`;
}

export function number(value: number): string {
  return new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(
    Number.isFinite(value) ? value : 0,
  );
}

export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${Math.round(value)}%`;
}

export function normalizePaymentMethod(raw?: string): string {
  const value = (raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (value.includes('credito')) return 'tarjeta crédito';
  if (value.includes('debito')) return 'tarjeta débito';
  if (value.includes('transfer')) return 'transferencia';
  if (value.includes('vale')) return 'vales';
  if (value.includes('efectivo')) return 'efectivo';
  return 'efectivo';
}

function parseDate(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T12:00:00`);
}

export function dateShort(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' })
    .format(parseDate(iso))
    .replace('.', '');
}

export function dateLong(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(parseDate(iso))
    .replace('.', '');
}

export function dateLongYear(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
    .format(parseDate(iso))
    .replace('.', '');
}

export function dateMonthYear(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    month: 'short',
    year: 'numeric',
  })
    .format(parseDate(iso))
    .replace('.', '');
}

export function relativeDate(iso: string): string {
  const today = todayISO();
  if (iso.slice(0, 10) === today) return 'Hoy';
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  if (iso.slice(0, 10) === yesterday.toISOString().slice(0, 10)) return 'Ayer';
  return dateShort(iso);
}

export function todayISO(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '01';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function currentMonth(): string {
  return todayISO().slice(0, 7);
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const text = new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function monthShort(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)))
    .replace('.', '');
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Días que quedan del mes, contando hoy. 0 si el mes ya pasó. */
export function daysLeftInMonth(month: string): number {
  const today = todayISO();
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  if (month < today.slice(0, 7)) return 0;
  if (month > today.slice(0, 7)) return daysInMonth;
  return Math.max(1, daysInMonth - Number(today.slice(8, 10)) + 1);
}

export function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hour12: false,
      timeZone: 'America/Mexico_City',
    }).format(new Date()),
  );
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export const CATEGORY_OPTIONS = [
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

export const UNIT_OPTIONS = ['pza', 'kg', 'g', 'L', 'ml', 'paquete', 'docena'] as const;

export const PAYMENT_OPTIONS = [
  'efectivo',
  'tarjeta débito',
  'tarjeta crédito',
  'transferencia',
  'vales',
  'otro',
] as const;

interface CategoryMeta {
  label: string;
  emoji: string;
  bg: string;
  text: string;
  dot: string;
}

export const CATEGORY_META: Record<string, CategoryMeta> = {
  despensa: { label: 'Despensa', emoji: '🥫', bg: 'bg-amber-100', text: 'text-amber-600', dot: '#E8A33D' },
  'frutas-verduras': { label: 'Frutas y verduras', emoji: '🥬', bg: 'bg-brand-100', text: 'text-brand-600', dot: '#2F6B58' },
  carnes: { label: 'Carnes', emoji: '🍗', bg: 'bg-[#FBE3DE]', text: 'text-[#B4472C]', dot: '#C2643F' },
  lacteos: { label: 'Lácteos', emoji: '🥛', bg: 'bg-[#E4EEF9]', text: 'text-[#3A6B9E]', dot: '#4A7FB5' },
  panaderia: { label: 'Panadería', emoji: '🥖', bg: 'bg-[#F7EBDD]', text: 'text-[#A06A33]', dot: '#C08A4E' },
  bebidas: { label: 'Bebidas', emoji: '🧃', bg: 'bg-[#E0F1F0]', text: 'text-[#2A7A78]', dot: '#2E8B87' },
  congelados: { label: 'Congelados', emoji: '🧊', bg: 'bg-[#E3F0F8]', text: 'text-[#3B7EA1]', dot: '#4C9BC4' },
  limpieza: { label: 'Limpieza', emoji: '🧽', bg: 'bg-[#E9E8F8]', text: 'text-[#5A55A5]', dot: '#6C66B8' },
  higiene: { label: 'Higiene', emoji: '🧴', bg: 'bg-[#FBE6EF]', text: 'text-[#A94D75]', dot: '#C25E8B' },
  mascotas: { label: 'Mascotas', emoji: '🐾', bg: 'bg-[#F3E9DE]', text: 'text-[#8A6440]', dot: '#A47C55' },
  hogar: { label: 'Hogar', emoji: '🏠', bg: 'bg-[#EAEDF0]', text: 'text-[#5A6672]', dot: '#6E7B87' },
  otros: { label: 'Otros', emoji: '📦', bg: 'bg-cream-200', text: 'text-muted', dot: '#A69B8C' },
};

export function categoryMeta(category: string): CategoryMeta {
  return CATEGORY_META[category] ?? CATEGORY_META.otros;
}

const CATEGORY_KEYWORDS: Array<[string, string[]]> = [
  ['limpieza', ['detergente', 'cloro', 'limpiador', 'limpiador', 'suavizante', 'escoba', 'trapeador', 'fabuloso', 'pino', 'lavatrastes', 'jabon en polvo', 'sana', 'bolsa de basura']],
  ['higiene', ['shampoo', 'champu', 'pasta dental', 'cepillo', 'desodorante', 'papel higienico', 'toalla', 'rastrillo', 'jabon de bano', 'crema corporal', 'panal']],
  ['mascotas', ['croqueta', 'alimento para perro', 'alimento para gato', 'arena para gato', 'whiskas', 'pedigree', 'dog chow', 'cat chow']],
  ['lacteos', ['leche', 'yogurt', 'yogur', 'queso', 'crema', 'mantequilla', 'lacteo']],
  ['carnes', ['pollo', 'carne', 'res', 'cerdo', 'pescado', 'jamon', 'salchicha', 'tocino', 'huevo', 'bistec', 'milanesa', 'chorizo']],
  ['frutas-verduras', ['jitomate', 'tomate', 'cebolla', 'papa', 'aguacate', 'limon', 'manzana', 'platano', 'cilantro', 'zanahoria', 'chile', 'lechuga', 'naranja', 'ajo', 'pepino', 'calabaza', 'fruta', 'verdura', 'jitomate', 'mango', 'fresa', 'sandia', 'melon']],
  ['panaderia', ['pan', 'bolillo', 'tortilla', 'galleta', 'pastel', 'concha', 'baguette']],
  ['bebidas', ['agua', 'refresco', 'jugo', 'cerveza', 'vino', 'cafe', 'te ', 'coca', 'pepsi', 'sprite', 'gatorade']],
  ['congelados', ['helado', 'congelado', 'nugget', 'verduras congeladas']],
  ['despensa', ['arroz', 'frijol', 'pasta', 'aceite', 'azucar', 'sal ', 'harina', 'atun', 'mayonesa', 'catsup', 'cereal', 'sopa', 'lenteja', 'garbanzo', 'maiz', 'avena', 'miel', 'especias', 'salsa']],
  ['hogar', ['foco', 'pila', 'servilleta', 'plato', 'vaso', 'bolsa', 'escoba', 'vela', 'clavo']],
];

export function guessCategory(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    if (keywords.some((keyword) => clean.includes(keyword))) return category;
  }
  return 'otros';
}

export const PERSONAL_CATEGORY_META: Record<string, CategoryMeta> = {
  'comida-fuera': { label: 'Comida fuera', emoji: '🍔', bg: 'bg-amber-100', text: 'text-amber-600', dot: '#E8A33D' },
  transporte: { label: 'Transporte', emoji: '🚗', bg: 'bg-[#E4EEF9]', text: 'text-[#3A6B9E]', dot: '#4A7FB5' },
  ropa: { label: 'Ropa', emoji: '👕', bg: 'bg-[#FBE6EF]', text: 'text-[#A94D75]', dot: '#C25E8B' },
  salud: { label: 'Salud', emoji: '💊', bg: 'bg-[#FBE3DE]', text: 'text-[#B4472C]', dot: '#C2643F' },
  belleza: { label: 'Belleza', emoji: '💅', bg: 'bg-[#F3E8FA]', text: 'text-[#7A4C9E]', dot: '#9B6BC0' },
  tecnologia: { label: 'Tecnología', emoji: '💻', bg: 'bg-[#EAEDF0]', text: 'text-[#5A6672]', dot: '#6E7B87' },
  suscripciones: { label: 'Suscripciones', emoji: '📱', bg: 'bg-[#E0F1F0]', text: 'text-[#2A7A78]', dot: '#2E8B87' },
  hobbies: { label: 'Hobbies', emoji: '🎮', bg: 'bg-[#F7EBDD]', text: 'text-[#A06A33]', dot: '#C08A4E' },
  educacion: { label: 'Educación', emoji: '📚', bg: 'bg-[#E9E8F8]', text: 'text-[#5A55A5]', dot: '#6C66B8' },
  regalos: { label: 'Regalos', emoji: '🎁', bg: 'bg-[#FBE6EF]', text: 'text-[#A94D75]', dot: '#D07AA0' },
  mascotas: { label: 'Mascotas', emoji: '🐾', bg: 'bg-[#F3E9DE]', text: 'text-[#8A6440]', dot: '#A47C55' },
  otros: { label: 'Otros', emoji: '📦', bg: 'bg-cream-200', text: 'text-muted', dot: '#A69B8C' },
};

export function personalCategoryMeta(category: string): CategoryMeta {
  return PERSONAL_CATEGORY_META[category] ?? PERSONAL_CATEGORY_META.otros;
}

export const SERVICE_CATEGORY_META: Record<string, CategoryMeta> = {
  agua: { label: 'Agua', emoji: '💧', bg: 'bg-[#E3F0F8]', text: 'text-[#3B7EA1]', dot: '#4C9BC4' },
  luz: { label: 'Luz', emoji: '💡', bg: 'bg-amber-100', text: 'text-amber-600', dot: '#E8A33D' },
  gas: { label: 'Gas', emoji: '🔥', bg: 'bg-[#FBE3DE]', text: 'text-[#B4472C]', dot: '#C2643F' },
  internet: { label: 'Internet', emoji: '🌐', bg: 'bg-[#E0F1F0]', text: 'text-[#2A7A78]', dot: '#2E8B87' },
  telefono: { label: 'Teléfono', emoji: '📱', bg: 'bg-[#E9E8F8]', text: 'text-[#5A55A5]', dot: '#6C66B8' },
  streaming: { label: 'Streaming', emoji: '📺', bg: 'bg-[#FBE6EF]', text: 'text-[#A94D75]', dot: '#C25E8B' },
  renta: { label: 'Renta', emoji: '🏠', bg: 'bg-brand-50', text: 'text-brand-600', dot: '#2F6B58' },
  seguro: { label: 'Seguro', emoji: '🛡️', bg: 'bg-[#EAEDF0]', text: 'text-[#5A6672]', dot: '#6E7B87' },
  mantenimiento: { label: 'Mantenimiento', emoji: '🔧', bg: 'bg-[#F3E9DE]', text: 'text-[#8A6440]', dot: '#A47C55' },
  otro: { label: 'Otro', emoji: '🧾', bg: 'bg-cream-200', text: 'text-muted', dot: '#A69B8C' },
};

export function serviceCategoryMeta(category: string): CategoryMeta {
  return SERVICE_CATEGORY_META[category] ?? SERVICE_CATEGORY_META.otro;
}

export function goalStatusMeta(status: string): {
  label: string;
  tone: 'brand' | 'good' | 'warn';
} {
  if (status === 'achieved') return { label: 'Lograda', tone: 'good' };
  if (status === 'overdue') return { label: 'Fecha pasada', tone: 'warn' };
  return { label: 'En curso', tone: 'brand' };
}

export function feasibilityMeta(feasibility: string): {
  label: string;
  bg: string;
  text: string;
} {
  if (feasibility === 'facil') return { label: 'Muy alcanzable', bg: 'bg-[#E4F3E9]', text: 'text-[#2C7A4B]' };
  if (feasibility === 'dificil') return { label: 'Necesita ajustes', bg: 'bg-[#FBEDE8]', text: 'text-[#A85333]' };
  return { label: 'Ajustado pero posible', bg: 'bg-amber-100', text: 'text-amber-600' };
}

export const GOAL_EMOJIS = ['✈️', '🗾', '🏝️', '🚗', '🏡', '💍', '🎓', '🐶', '🛟', '🎁', '💻', '🌱'] as const;

export const COOKBOOK_CATEGORY_META: Record<string, CategoryMeta> = {
  desayuno: { label: 'Desayuno', emoji: '🍳', bg: 'bg-amber-100', text: 'text-amber-600', dot: '#E8A33D' },
  comida: { label: 'Comida', emoji: '🍲', bg: 'bg-[#FBE3DE]', text: 'text-[#B4472C]', dot: '#C2643F' },
  cena: { label: 'Cena', emoji: '🌙', bg: 'bg-[#E9E8F8]', text: 'text-[#5A55A5]', dot: '#6C66B8' },
  postre: { label: 'Postre', emoji: '🍰', bg: 'bg-[#FBE6EF]', text: 'text-[#A94D75]', dot: '#C25E8B' },
  snack: { label: 'Snack', emoji: '🥪', bg: 'bg-[#F7EBDD]', text: 'text-[#A06A33]', dot: '#C08A4E' },
  bebida: { label: 'Bebida', emoji: '🥤', bg: 'bg-[#E0F1F0]', text: 'text-[#2A7A78]', dot: '#2E8B87' },
  otro: { label: 'Otro', emoji: '🍽️', bg: 'bg-cream-200', text: 'text-muted', dot: '#A69B8C' },
};

export const COOKBOOK_CATEGORIES = Object.keys(COOKBOOK_CATEGORY_META);

export function cookbookCategoryMeta(category: string): CategoryMeta {
  return COOKBOOK_CATEGORY_META[category] ?? COOKBOOK_CATEGORY_META.otro;
}

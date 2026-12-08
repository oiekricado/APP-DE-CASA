export interface User {
  id: string;
  email: string;
  name: string;
  color: string;
}

export interface PurchaseItem {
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
  source: 'manual' | 'ticket' | string;
  imageUrl: string | null;
  items: PurchaseItem[];
  itemsCount: number;
  createdAt: string;
  updatedAt: string;
  userName?: string;
  userColor?: string;
}

export interface PurchaseItemInput {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice?: number;
  total: number;
  isFood: boolean;
}

export interface PurchaseInput {
  store: string;
  purchasedAt: string;
  total?: number;
  paymentMethod?: string;
  notes?: string;
  source?: 'manual' | 'ticket';
  imageDataUrl?: string;
  aiRaw?: string;
  items: PurchaseItemInput[];
}

export interface CategoryTotal {
  category: string;
  label: string;
  total: number;
  pct: number;
}

export interface ProductStore {
  store: string;
  price: number;
  date: string;
}

export interface ProductStat {
  normalized: string;
  name: string;
  category: string;
  unit: string;
  times: number;
  quantity: number;
  totalSpent: number;
  lastPrice: number;
  avgPrice: number;
  prevPrice: number | null;
  priceChangePct: number | null;
  monthlyQty: number;
  lastDate: string;
  lastStore: string;
  stores: ProductStore[];
}

export interface RecentPurchase {
  id: string;
  store: string;
  purchasedAt: string;
  total: number;
  source: string;
  hasImage: boolean;
  itemsCount: number;
  userName: string;
  userColor: string;
}

export interface InventorySnapshot {
  items: number;
  lowStock: number;
  foodItems: number;
  value: number;
}

export interface DashboardData {
  month: string;
  monthLabel: string;
  total: number;
  count: number;
  avgTicket: number;
  previousTotal: number;
  changePct: number | null;
  changePartial: boolean;
  budget: number;
  budgetPct: number | null;
  categories: CategoryTotal[];
  stores: { store: string; total: number; count: number }[];
  products: ProductStat[];
  recent: RecentPurchase[];
  pantry: InventorySnapshot;
  categoryComparison: { category: string; label: string; current: number; previous: number }[];
  series: { month: string; total: number; count: number }[];
}

export interface InventoryItem {
  id: string;
  normalized: string;
  name: string;
  category: string;
  categoryLabel: string;
  unit: string;
  quantity: number;
  isFood: boolean;
  source: string;
  updatedAt: string;
  lastPrice: number;
  value: number;
  lowStock: boolean;
}

export interface InventoryResponse {
  items: InventoryItem[];
  totalValue: number;
  lowStock: number;
  counts: { total: number; food: number; nonFood: number };
}

export interface ProductSuggestion {
  name: string;
  normalized: string;
  category: string;
  unit: string;
  unitPrice: number;
  lastStore: string;
  lastDate: string;
  times: number;
}

export interface StatsData {
  months: number;
  from: string;
  to: string;
  series: { month: string; total: number; count: number }[];
  summary: {
    total: number;
    count: number;
    avgTicket: number;
    itemsCount: number;
    itemsPerTicket: number;
    uniqueProducts: number;
  };
  categories: CategoryTotal[];
  stores: { store: string; total: number; count: number }[];
  topProducts: ProductStat[];
  priceIncreases: ProductStat[];
  priceDrops: ProductStat[];
  smallPurchases: { count: number; sum: number; share: number };
}

export interface RuleInsight {
  id: string;
  type: string;
  tone: 'warn' | 'good' | 'info';
  title: string;
  detail: string;
  monthlySaving: number;
}

export interface AiSavings {
  summary: string;
  score: number;
  recommendations: { title: string; detail: string; monthlySaving: number }[];
  createdAt?: string;
}

export interface InsightsData {
  month: string;
  rules: RuleInsight[];
  aiEnabled: boolean;
  ai: AiSavings | null;
  potentialSaving: number;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  minutes: number;
  servings: number;
  ingredients: { name: string; quantity: string; inPantry: boolean }[];
  steps: string[];
  missing: string[];
  tip: string;
  createdAt: string;
}

export interface RecipesData {
  recipes: Recipe[];
  aiEnabled?: boolean;
  cached?: boolean;
  stale?: boolean;
  generatedAt?: string;
}

export interface ReceiptDraft {
  store: string;
  purchasedAt: string;
  total: number;
  paymentMethod?: string;
  items: {
    name: string;
    category: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    total: number;
    isFood: boolean;
  }[];
}

export interface SettingsData {
  householdName: string;
  currency: string;
  monthlyBudget: number;
  month: string;
  monthLabel: string;
  aiEnabled: boolean;
  aiProvider: string;
  aiModel: string;
  users: { id: string; name: string; email: string; color: string }[];
  counts: { purchases: number; items: number; inventory: number };
  ticketStorage: string;
}

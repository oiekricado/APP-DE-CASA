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
  personal: {
    total: number;
    count: number;
    byUser: { userId: string; name: string; color: string; total: number; count: number }[];
  };
  services: {
    total: number;
    paid: number;
    pending: number;
    pendingCount: number;
    overdueCount: number;
    next: { id: string; name: string; amount: number; dueDate: string; status: string } | null;
  };
  goals: {
    count: number;
    activeCount: number;
    totalSaved: number;
    totalTarget: number;
    next: GoalProgress | null;
  };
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

// ── Gastos personales ───────────────────────────────────────────────────────

export interface PersonalExpense {
  id: string;
  userId: string;
  description: string;
  amount: number;
  category: string;
  categoryLabel: string;
  spentAt: string;
  paymentMethod: string;
  notes: string;
  imageUrl: string | null;
  createdAt: string;
  userName: string;
  userColor: string;
}

export interface PersonalSummary {
  month: string;
  total: number;
  count: number;
  previousTotal: number;
  changePct: number | null;
  byUser: { userId: string; name: string; color: string; total: number; count: number }[];
  byCategory: { category: string; label: string; total: number; pct: number }[];
  series: { month: string; total: number }[];
}

export interface PersonalData {
  month: string;
  monthLabel: string;
  expenses: PersonalExpense[];
  summary: PersonalSummary;
  users: { id: string; name: string; color: string }[];
}

export interface PersonalPayload {
  description: string;
  amount: number;
  category: string;
  spentAt: string;
  paymentMethod: string;
  notes: string;
  imageDataUrl?: string;
}

// ── Servicios ───────────────────────────────────────────────────────────────

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  provider: string;
  expectedAmount: number;
  amount: number;
  dueDay: number;
  dueDate: string;
  paidAt: string | null;
  status: 'pagado' | 'pendiente' | 'vencido';
  hasPayment: boolean;
  notes: string;
}

export interface ServiceData {
  month: string;
  monthLabel: string;
  services: ServiceItem[];
  totals: {
    total: number;
    paid: number;
    pending: number;
    pendingCount: number;
    overdueCount: number;
    overdueAmount: number;
  };
  next: ServiceItem | null;
  history: { period: string; total: number; paid: number }[];
}

export interface ServicePayload {
  name: string;
  category: string;
  provider: string;
  expectedAmount: number;
  dueDay: number;
  notes: string;
}

// ── Metas de ahorro ─────────────────────────────────────────────────────────

export type GoalStatus = 'active' | 'achieved' | 'overdue';

export interface GoalProgress {
  id: string;
  name: string;
  emoji: string;
  targetAmount: number;
  savedAmount: number;
  remaining: number;
  progressPct: number;
  targetDate: string;
  daysLeft: number;
  monthsLeft: number;
  monthlyNeeded: number;
  weeklyNeeded: number;
  status: GoalStatus;
  contributionsCount: number;
  notes: string;
  createdBy: string | null;
  creatorName: string | null;
  createdAt: string;
}

export interface GoalContribution {
  id: string;
  amount: number;
  note: string;
  contributedAt: string;
  userName: string | null;
  userColor: string | null;
}

export interface GoalPlanCut {
  category: string;
  currentMonthly: number;
  suggestedMonthly: number;
  saving: number;
  tip: string;
}

export interface GoalPlanAction {
  title: string;
  detail: string;
  saving: number;
}

export interface GoalPlanMilestone {
  month: string;
  cumulative: number;
}

export interface GoalPlan {
  summary: string;
  feasibility: 'facil' | 'ajustado' | 'dificil';
  monthlyNeeded: number;
  weeklyNeeded: number;
  identifiedSavings: number;
  cuts: GoalPlanCut[];
  actions: GoalPlanAction[];
  milestones: GoalPlanMilestone[];
  createdAt?: string;
}

export interface GoalsData {
  goals: GoalProgress[];
  aiEnabled: boolean;
  summary: {
    count: number;
    activeCount: number;
    totalSaved: number;
    totalTarget: number;
    monthlyNeeded: number;
  };
}

export interface GoalDetailData {
  goal: GoalProgress;
  contributions: GoalContribution[];
  plan: GoalPlan | null;
  aiEnabled: boolean;
}

export interface GoalPayload {
  name: string;
  emoji: string;
  targetAmount: number;
  targetDate: string;
  notes: string;
  initialAmount?: number;
}

// ── Recetario ───────────────────────────────────────────────────────────────

export type CookbookIngredientStatus = 'ok' | 'low' | 'missing' | 'check';

export interface CookbookIngredient {
  id: string;
  name: string;
  normalized: string;
  quantity: number;
  unit: string;
  status: CookbookIngredientStatus;
  available: number | null;
  missingAmount: number;
  inventoryId: string | null;
  inventoryName: string | null;
  inventoryUnit: string | null;
  inventoryQuantity: number | null;
}

export interface CookbookMissingItem {
  name: string;
  quantity: number;
  unit: string;
  missingAmount: number;
  status: 'low' | 'missing';
}

export interface CookbookCheckItem {
  name: string;
  quantity: number;
  unit: string;
  inventoryName: string | null;
  inventoryUnit: string | null;
  inventoryQuantity: number | null;
}

export interface CookbookRecipe {
  id: string;
  name: string;
  description: string;
  category: string;
  categoryLabel: string;
  servings: number;
  minutes: number;
  ingredients: CookbookIngredient[];
  steps: string[];
  notes: string;
  ready: boolean;
  missingCount: number;
  checkCount: number;
  missing: CookbookMissingItem[];
  checkIngredients: CookbookCheckItem[];
  ingredientNames: string[];
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CookbookData {
  recipes: CookbookRecipe[];
  summary: { total: number; ready: number; missing: number };
}

export interface CookbookPayload {
  name: string;
  description: string;
  category: string;
  servings: number;
  minutes: number;
  ingredients: { name: string; quantity: number; unit: string }[];
  steps: string[];
  notes: string;
}

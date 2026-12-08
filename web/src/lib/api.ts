import type {
  AiSavings,
  DashboardData,
  InsightsData,
  InventoryItem,
  InventoryResponse,
  ProductSuggestion,
  Purchase,
  PurchaseInput,
  Recipe,
  RecipesData,
  ReceiptDraft,
  SettingsData,
  StatsData,
  User,
} from './types';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor.');
  }

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, data?.error || 'Algo salió mal. Intenta de nuevo.', data?.code);
  }
  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<{ user: User }>('/auth/me'),

  logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST' }),

  dashboard: (month?: string) =>
    request<DashboardData>(`/dashboard${month ? `?month=${month}` : ''}`),

  purchases: (params: { month?: string; q?: string; store?: string } = {}) => {
    const search = new URLSearchParams();
    if (params.month) search.set('month', params.month);
    if (params.q) search.set('q', params.q);
    if (params.store) search.set('store', params.store);
    const suffix = search.toString();
    return request<{ purchases: Purchase[]; stores: string[] }>(
      `/purchases${suffix ? `?${suffix}` : ''}`,
    );
  },

  purchase: (id: string) => request<{ purchase: Purchase }>(`/purchases/${id}`),

  createPurchase: (payload: PurchaseInput) =>
    request<{ purchase: Purchase }>('/purchases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePurchase: (id: string, payload: Partial<PurchaseInput>) =>
    request<{ purchase: Purchase }>(`/purchases/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deletePurchase: (id: string) =>
    request<{ ok: true }>(`/purchases/${id}`, { method: 'DELETE' }),

  suggestProducts: (q: string) =>
    request<{ products: ProductSuggestion[] }>(
      `/purchases/products/suggest?q=${encodeURIComponent(q)}`,
    ),

  inventory: () => request<InventoryResponse>('/inventory'),

  addInventoryItem: (payload: {
    name: string;
    category: string;
    quantity: number;
    unit: string;
    isFood: boolean;
  }) =>
    request<{ item: InventoryItem }>('/inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInventoryItem: (
    id: string,
    payload: { quantity?: number; delta?: number; name?: string; category?: string; unit?: string },
  ) =>
    request<{ item: InventoryItem }>(`/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteInventoryItem: (id: string) =>
    request<{ ok: true }>(`/inventory/${id}`, { method: 'DELETE' }),

  recipes: () => request<RecipesData>('/recipes'),

  generateRecipes: (force = false) =>
    request<RecipesData & { pantry?: number }>('/recipes/generate', {
      method: 'POST',
      body: JSON.stringify({ force }),
    }),

  stats: (months = 6) => request<StatsData>(`/stats?months=${months}`),

  insights: (month?: string) =>
    request<InsightsData>(`/insights${month ? `?month=${month}` : ''}`),

  generateInsights: (month?: string) =>
    request<{ ai: AiSavings; rules: InsightsData['rules'] }>('/insights/generate', {
      method: 'POST',
      body: JSON.stringify({ month }),
    }),

  settings: () => request<SettingsData>('/settings'),

  saveSettings: (payload: { monthlyBudget?: number; householdName?: string }) =>
    request<{ ok: true }>('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  scanReceipt: (imageDataUrl: string) =>
    request<{ draft: ReceiptDraft }>('/ai/receipt', {
      method: 'POST',
      body: JSON.stringify({ imageDataUrl }),
    }),
};

export type { Recipe, AiSavings };

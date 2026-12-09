import { env, aiEnabled } from './env';
import {
  CATEGORIES,
  HttpError,
  UNITS,
  isFoodCategory,
  normalizeCategory,
  normalizeUnit,
  parseMoney,
  round2,
  todayInMexico,
} from './util';

export interface ReceiptItem {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  isFood: boolean;
}

export interface ReceiptDraft {
  store: string;
  purchasedAt: string;
  total: number;
  paymentMethod: string;
  items: ReceiptItem[];
}

export interface Recipe {
  title: string;
  description: string;
  minutes: number;
  servings: number;
  ingredients: { name: string; quantity: string; inPantry: boolean }[];
  steps: string[];
  missing: string[];
  tip: string;
}

export interface SavingsAnalysis {
  summary: string;
  score: number;
  recommendations: { title: string; detail: string; monthlySaving: number }[];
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
}

const GOAL_PROMPT = `Eres un asesor financiero de una pareja en México. Te dan una meta de ahorro concreta y datos reales de sus gastos.
Tu trabajo es decirles, con honestidad y sin regaños, cómo llegar a la meta y qué ajustar.

Devuelve SOLO un objeto JSON válido, sin markdown, con esta forma:
{
  "summary": string,
  "feasibility": "facil" | "ajustado" | "dificil",
  "monthlyNeeded": number,
  "weeklyNeeded": number,
  "identifiedSavings": number,
  "cuts": [
    { "category": string, "currentMonthly": number, "suggestedMonthly": number, "saving": number, "tip": string }
  ],
  "actions": [
    { "title": string, "detail": string, "saving": number }
  ],
  "milestones": [
    { "month": "YYYY-MM", "cumulative": number }
  ]
}

Reglas:
- "summary": 2 o 3 frases cálidas y concretas; menciona la meta, el plazo y si es realista.
- "feasibility": "facil" si el ahorro necesario es menor al 10% de su gasto mensual, "ajustado" si es entre 10% y 25%, "dificil" si es más.
- "monthlyNeeded" y "weeklyNeeded": lo que deben apartar para llegar a tiempo.
- "cuts": 2 a 5 categorías reales de los datos, con su gasto mensual actual, una meta mensual sugerida y el ahorro resultante. "saving" debe ser exactamente currentMonthly - suggestedMonthly.
- "actions": 2 a 4 acciones muy específicas usando nombres de productos, tiendas o servicios que aparecen en los datos (por ejemplo cambiar una marca, cancelar una suscripción, comprar en otra tienda). "saving" mensual estimado o 0.
- "identifiedSavings": suma de los ahorros de cuts + actions, redondeada.
- "milestones": 3 a 8 meses futuros en formato YYYY-MM con el ahorro acumulado esperado, empezando por el ahorro que ya tienen más el primer aporte. Deben terminar en la meta o cerca de ella.
- Español mexicano, tuteo, cero tecnicismos. No inventes datos que no estén en el contexto.
- Si ya ahorraron una parte, considera el monto restante, no la meta completa.`;

export async function generateGoalPlan(context: unknown): Promise<GoalPlan> {
  const raw = await chat(
    [
      { role: 'system', content: GOAL_PROMPT },
      {
        role: 'user',
        content: `Datos para el plan (JSON):\n${JSON.stringify(context)}\n\nGenera el plan para llegar a la meta.`,
      },
    ],
    { temperature: 0.4, maxTokens: 7000 },
  );

  const parsed = extractJson<Partial<GoalPlan>>(raw);
  const cuts = (Array.isArray(parsed.cuts) ? parsed.cuts : [])
    .slice(0, 6)
    .map((cut) => {
      const currentMonthly = round2(Math.max(0, Number(cut?.currentMonthly) || 0));
      const suggestedMonthly = round2(Math.max(0, Number(cut?.suggestedMonthly) || 0));
      const saving =
        currentMonthly > 0
          ? round2(Math.max(0, currentMonthly - suggestedMonthly))
          : round2(Math.max(0, Number(cut?.saving) || 0));
      return {
        category: String(cut?.category ?? ''),
        currentMonthly,
        suggestedMonthly,
        saving,
        tip: String(cut?.tip ?? ''),
      };
    })
    .filter((cut) => cut.category);
  const actions = (Array.isArray(parsed.actions) ? parsed.actions : [])
    .slice(0, 5)
    .map((action) => ({
      title: String(action?.title ?? ''),
      detail: String(action?.detail ?? ''),
      saving: round2(Math.max(0, Number(action?.saving) || 0)),
    }))
    .filter((action) => action.title);
  const milestones = (Array.isArray(parsed.milestones) ? parsed.milestones : [])
    .filter((milestone) => /^\d{4}-\d{2}$/.test(String(milestone?.month ?? '')))
    .map((milestone) => ({
      month: String(milestone.month),
      cumulative: round2(Math.max(0, Number(milestone?.cumulative) || 0)),
    }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(0, 12);

  const feasibility: GoalPlan['feasibility'] = ['facil', 'ajustado', 'dificil'].includes(
    String(parsed.feasibility),
  )
    ? (parsed.feasibility as GoalPlan['feasibility'])
    : 'ajustado';

  return {
    summary: String(parsed.summary ?? ''),
    feasibility,
    monthlyNeeded: round2(Math.max(0, Number(parsed.monthlyNeeded) || 0)),
    weeklyNeeded: round2(Math.max(0, Number(parsed.weeklyNeeded) || 0)),
    identifiedSavings: round2(
      cuts.reduce((sum, cut) => sum + cut.saving, 0) +
        actions.reduce((sum, action) => sum + action.saving, 0),
    ),
    cuts,
    actions,
    milestones,
  };
}

interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >;
}

function assertAi(): void {
  if (!aiEnabled) {
    throw new HttpError(
      503,
      'La IA aún no está configurada. Agrega AI_API_KEY en las variables de entorno.',
      'ai_disabled',
    );
  }
}

async function chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  assertAi();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 120_000);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.ai.apiKey}`,
    };
    if (env.ai.provider === 'opencode') {
      headers['x-opencode-session'] = `casa-app-${Date.now()}`;
      headers['User-Agent'] = 'casa-household-app/1.0';
    }

    const response = await fetch(`${env.ai.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: env.ai.model,
        messages,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? 8192,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('[ai] error', response.status, detail.slice(0, 500));
      const status = response.status === 401 || response.status === 403 ? 502 : 502;
      throw new HttpError(
        status,
        response.status === 401 || response.status === 403
          ? 'La IA rechazó la clave de API. Revísala en Ajustes o en las variables de entorno.'
          : 'La IA no respondió correctamente. Intenta de nuevo en unos segundos.',
        'ai_error',
      );
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new HttpError(502, 'La IA no devolvió contenido.', 'ai_empty');
    return content;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if ((error as Error).name === 'AbortError') {
      throw new HttpError(504, 'La IA tardó demasiado en responder. Intenta de nuevo.', 'ai_timeout');
    }
    console.error('[ai] request failed', error);
    throw new HttpError(502, 'No pudimos conectar con la IA.', 'ai_unreachable');
  } finally {
    clearTimeout(timeout);
  }
}

function extractJson<T>(raw: string): T {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();

  const firstCurly = text.indexOf('{');
  const firstSquare = text.indexOf('[');
  const start =
    firstSquare >= 0 && (firstCurly === -1 || firstSquare < firstCurly) ? firstSquare : firstCurly;
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (start === -1 || end === -1 || end <= start) {
    throw new HttpError(502, 'La IA devolvió un formato inesperado. Intenta de nuevo.', 'ai_parse');
  }
  try {
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    throw new HttpError(502, 'La IA devolvió un formato inesperado. Intenta de nuevo.', 'ai_parse');
  }
}

// ── Ticket ──────────────────────────────────────────────────────────────────

const RECEIPT_PROMPT = `Eres un experto digitalizando tickets de compra mexicanos (supermercados, tiendas de barrio, farmacias, ferreterías).
Analiza la foto y extrae la compra. Devuelve SOLO un objeto JSON válido, sin markdown ni explicaciones, con esta forma exacta:
{
  "store": string,
  "purchasedAt": "YYYY-MM-DD",
  "total": number,
  "paymentMethod": string,
  "items": [
    {
      "name": string,
      "category": string,
      "quantity": number,
      "unit": string,
      "unitPrice": number,
      "total": number,
      "isFood": boolean
    }
  ]
}

Reglas:
- "store": nombre legible de la tienda (limpiado, sin RFC ni dirección). Si no se distingue, "Ticket".
- "purchasedAt": fecha del ticket en formato YYYY-MM-DD. Si no se ve, usa ${todayInMexico()}.
- "total": total pagado en pesos MXN (con IVA). Si hay descuentos aplicados, usa el total final.
- "paymentMethod": forma de pago si aparece en el ticket: "efectivo", "tarjeta débito", "tarjeta crédito", "transferencia", "vales" u "otro". Si no se ve, usa "efectivo".
- Incluye SOLO productos comprados. Ignora subtotal, IVA, total, cambio, redondeo, puntos, promociones, encabezados, RFC, folio, forma de pago.
- Si una línea es "3 x 25.00 75.00", quantity = 3, unitPrice = 25, total = 75.
- Si el ticket solo muestra el total de la línea, calcula unitPrice = total / quantity.
- "category" debe ser una de: ${CATEGORIES.join(', ')}.
- "unit" debe ser una de: ${UNITS.join(', ')}. Usa "pza" si no hay unidad, "kg" para granel por kilo, "L" para líquidos.
- "isFood": true si es comida o bebida para consumo humano; false para limpieza, higiene, mascotas y hogar.
- Nombres limpios y legibles en español: "LECHE ENTERA LALA 1L" → "Leche entera Lala 1 L". Sin códigos de barras ni abreviaturas raras.
- Si el ticket está borroso, deduce lo mejor posible. No inventes productos que no aparezcan.
- Convierte todos los números a número (sin símbolo de pesos).`;

export async function analyzeReceipt(imageDataUrl: string): Promise<ReceiptDraft> {
  const raw = await chat(
    [
      { role: 'system', content: RECEIPT_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Digitaliza este ticket de compra.' },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
    { temperature: 0.1, maxTokens: 8192 },
  );

  const parsed = extractJson<Partial<ReceiptDraft>>(raw);
  const items: ReceiptItem[] = (Array.isArray(parsed.items) ? parsed.items : [])
    .map((item) => {
      const name = String(item?.name ?? '').trim();
      const category = normalizeCategory(String(item?.category ?? 'otros'));
      const quantity = Math.max(0.001, parseMoney(item?.quantity) || 1);
      const unit = normalizeUnit(String(item?.unit ?? 'pza'));
      let total = parseMoney(item?.total);
      let unitPrice = parseMoney(item?.unitPrice);
      if (!total && unitPrice) total = unitPrice * quantity;
      if (!unitPrice && total) unitPrice = total / quantity;
      return {
        name,
        category,
        quantity: round2(quantity),
        unit,
        unitPrice: round2(unitPrice),
        total: round2(total),
        isFood: typeof item?.isFood === 'boolean' ? item.isFood : isFoodCategory(category),
      };
    })
    .filter((item) => item.name.length > 0);

  const itemsTotal = round2(items.reduce((sum, item) => sum + item.total, 0));
  const total = parseMoney(parsed.total) || itemsTotal;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.purchasedAt ?? ''))
    ? String(parsed.purchasedAt)
    : todayInMexico();

  return {
    store: String(parsed.store ?? '').trim() || 'Ticket',
    purchasedAt: date,
    total: round2(total),
    paymentMethod: normalizePaymentMethod(parsed.paymentMethod),
    items,
  };
}

function normalizePaymentMethod(raw: unknown): string {
  const value = String(raw ?? '')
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

// ── Recetas ─────────────────────────────────────────────────────────────────

const RECIPE_PROMPT = `Eres un cocinero mexicano práctico que ayuda a una pareja a cocinar con lo que ya tiene en casa.
Recibirás el inventario de la despensa (nombre, cantidad y unidad). Propón recetas realistas usando PRIORITARIAMENTE esos ingredientes.
Asume que la casa tiene lo básico: sal, aceite, agua, y especias comunes. No asumas otros ingredientes.

Devuelve SOLO un objeto JSON válido, sin markdown, con esta forma:
{
  "recipes": [
    {
      "title": string,
      "description": string,
      "minutes": number,
      "servings": number,
      "ingredients": [{ "name": string, "quantity": string, "inPantry": boolean }],
      "steps": [string],
      "missing": [string],
      "tip": string
    }
  ]
}

Reglas:
- Exactamente 4 recetas, variadas (por ejemplo: algo rápido, algo con proteína, algo vegetariano, algo para dos días).
- "ingredients": cantidades concretas ("2 piezas", "1 taza", "250 g").
- "inPantry": true si el ingrediente está en el inventario.
- "missing": lista corta de lo que falta comprar (puede estar vacía). Máximo 3 por receta.
- "steps": 3 a 6 pasos cortos y claros, en español.
- "minutes": tiempo total realista. "servings": porciones.
- "tip": un consejo de aprovechamiento o sustitución.
- Prioriza ingredientes que estén por acabarse y evita recetas que usen ingredientes que no hay, salvo los de "missing".`;

export async function generateRecipes(pantry: { name: string; quantity: number; unit: string }[]): Promise<Recipe[]> {
  const raw = await chat(
    [
      { role: 'system', content: RECIPE_PROMPT },
      {
        role: 'user',
        content: `Inventario actual de la despensa:\n${pantry
          .map((item) => `- ${item.name}: ${item.quantity} ${item.unit}`)
          .join('\n')}\n\nGenera las recetas.`,
      },
    ],
    { temperature: 0.7, maxTokens: 8192 },
  );

  const parsed = extractJson<{ recipes?: Recipe[] }>(raw);
  const recipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
  return recipes
    .filter((recipe) => recipe && typeof recipe.title === 'string')
    .slice(0, 6)
    .map((recipe) => ({
      title: String(recipe.title),
      description: String(recipe.description ?? ''),
      minutes: Math.max(5, Math.round(Number(recipe.minutes) || 30)),
      servings: Math.max(1, Math.round(Number(recipe.servings) || 2)),
      ingredients: (Array.isArray(recipe.ingredients) ? recipe.ingredients : []).map((ingredient) => ({
        name: String(ingredient?.name ?? ''),
        quantity: String(ingredient?.quantity ?? ''),
        inPantry: Boolean(ingredient?.inPantry),
      })),
      steps: (Array.isArray(recipe.steps) ? recipe.steps : []).map(String),
      missing: (Array.isArray(recipe.missing) ? recipe.missing : []).map(String),
      tip: String(recipe.tip ?? ''),
    }));
}

// ── Análisis de ahorro ──────────────────────────────────────────────────────

const SAVINGS_PROMPT = `Eres un asesor financiero del hogar, cercano y directo, especializado en gasto doméstico en México.
Recibirás datos reales de compras de una pareja (gastos por mes, categorías, tiendas, productos con cambios de precio y compras pequeñas).
Devuelve SOLO un objeto JSON válido, sin markdown, con esta forma:
{
  "summary": string,
  "score": number,
  "recommendations": [
    { "title": string, "detail": string, "monthlySaving": number }
  ]
}

Reglas:
- "summary": 2 o 3 frases cálidas y concretas sobre cómo va el mes (sin regaños).
- "score": entero 0-100 de salud del gasto (100 = gastan muy por debajo del presupuesto y sin fugas).
- 3 a 5 recomendaciones accionables y específicas, basadas SOLO en los datos.
- "monthlySaving": ahorro estimado realista en pesos MXN al mes. Usa 0 si es un hábito sin ahorro medible.
- Menciona nombres de productos, tiendas o categorías reales de los datos.
- Español mexicano, tuteo, sin tecnicismos. Nada de listas dentro de los textos.`;

export async function generateSavings(context: unknown): Promise<SavingsAnalysis> {
  const raw = await chat(
    [
      { role: 'system', content: SAVINGS_PROMPT },
      {
        role: 'user',
        content: `Datos del hogar (JSON):\n${JSON.stringify(context)}\n\nGenera el análisis.`,
      },
    ],
    { temperature: 0.5, maxTokens: 6000 },
  );

  const parsed = extractJson<Partial<SavingsAnalysis>>(raw);
  return {
    summary: String(parsed.summary ?? ''),
    score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 60))),
    recommendations: (Array.isArray(parsed.recommendations) ? parsed.recommendations : [])
      .slice(0, 6)
      .map((recommendation) => ({
        title: String(recommendation?.title ?? ''),
        detail: String(recommendation?.detail ?? ''),
        monthlySaving: Math.max(0, round2(Number(recommendation?.monthlySaving) || 0)),
      })),
  };
}

import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';

function text(name: string, fallback = ''): string {
  const value = process.env[name];
  return value === undefined || value === '' ? fallback : value;
}

function num(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const provider = (text('AI_PROVIDER', 'gemini').toLowerCase() as AiProvider);

export type AiProvider = 'gemini' | 'openai' | 'opencode' | 'custom';

const providerDefaults: Record<AiProvider, { baseUrl: string; model: string }> = {
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-3.5-flash-lite',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  opencode: {
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    model: 'gemini-4-argon',
  },
  custom: {
    baseUrl: '',
    model: '',
  },
};

const knownProvider = (['gemini', 'openai', 'opencode', 'custom'] as const).includes(provider)
  ? provider
  : 'gemini';

export const dataDir = path.resolve(text('DATA_DIR', './data'));
export const ticketsDir = path.join(dataDir, 'tickets');

fs.mkdirSync(ticketsDir, { recursive: true });

interface SeedUser {
  name: string;
  email: string;
  password: string;
  color: string;
}

const seedUsers: SeedUser[] = [];
for (const n of [1, 2]) {
  const email = text(`USER${n}_EMAIL`);
  const password = text(`USER${n}_PASSWORD`);
  if (email && password) {
    seedUsers.push({
      name: text(`USER${n}_NAME`, email.split('@')[0]),
      email: email.toLowerCase(),
      password,
      color: n === 1 ? '#2f6b58' : '#c2643f',
    });
  }
}

export const env = {
  isProd: process.env.NODE_ENV === 'production',
  port: num('PORT', 8787),
  dataDir,
  ticketsDir,
  dbPath: path.join(dataDir, 'casa.db'),
  sessionDays: num('SESSION_DAYS', 30),
  currency: text('CURRENCY', 'MXN'),
  monthlyBudget: num('MONTHLY_BUDGET', 0),
  users: seedUsers,
  ai: {
    provider: knownProvider,
    apiKey: text('AI_API_KEY'),
    baseUrl: text('AI_BASE_URL', providerDefaults[knownProvider].baseUrl).replace(/\/+$/, ''),
    model: text('AI_MODEL', providerDefaults[knownProvider].model),
  },
};

export const aiEnabled = Boolean(env.ai.apiKey && env.ai.baseUrl && env.ai.model);

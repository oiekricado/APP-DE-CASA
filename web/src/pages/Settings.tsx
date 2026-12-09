import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Database,
  Download,
  Home,
  Info,
  KeyRound,
  LogOut,
  Save,
  Server,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { number } from '../lib/format';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageLoader,
  useToast,
} from '../components/ui';

const providerLabels: Record<string, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  opencode: 'OpenCode (Go / Console)',
  custom: 'Endpoint compatible con OpenAI',
};

export default function SettingsPage() {
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [householdName, setHouseholdName] = useState('');
  const [budget, setBudget] = useState('');
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!data || initialized) return;
    setHouseholdName(data.householdName);
    setBudget(data.monthlyBudget ? String(data.monthlyBudget) : '');
    setInitialized(true);
  }, [data, initialized]);

  const save = useMutation({
    mutationFn: () =>
      api.saveSettings({
        householdName: householdName.trim() || 'Nuestra casa',
        monthlyBudget: Math.max(0, Number(budget.replace(',', '.')) || 0),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      toast('Ajustes guardados');
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'No pudimos guardar.', 'error'),
  });

  if (isLoading || !data) return <PageLoader />;

  const dirty =
    initialized &&
    (householdName !== data.householdName ||
      (Number(budget.replace(',', '.')) || 0) !== data.monthlyBudget);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[26px] leading-tight">Ajustes</h1>
        <p className="mt-0.5 text-[13px] text-muted">La casa, las cuentas y la IA.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Home className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[13.5px] font-bold text-ink">Nuestro hogar</p>
              <p className="text-[11.5px] text-muted">Nombre y presupuesto mensual</p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <Field label="Nombre del hogar" htmlFor="household">
              <Input
                id="household"
                value={householdName}
                onChange={(event) => setHouseholdName(event.target.value)}
                placeholder="Nuestra casa"
                maxLength={60}
                className="bg-white"
              />
            </Field>
            <Field
              label="Presupuesto mensual"
              htmlFor="budget"
              hint="Con esto calculamos cuánto les queda y las alertas de gasto."
            >
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-muted">
                  $
                </span>
                <Input
                  id="budget"
                  inputMode="decimal"
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  placeholder="8000"
                  className="bg-white pl-8"
                />
              </div>
            </Field>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-cream-50 px-4 py-3">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
                  <Wallet className="h-3.5 w-3.5" /> Compras registradas
                </p>
                <p className="mt-0.5 text-[15px] font-bold text-ink">En total</p>
              </div>
              <p className="text-[15px] font-bold text-ink">
                {number(data.counts.purchases)} compras
              </p>
            </div>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty} className="w-full">
              <Save className="h-4 w-4" /> Guardar ajustes
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E4EEF9] text-[#3A6B9E]">
              <Users className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[13.5px] font-bold text-ink">Las cuentas</p>
              <p className="text-[11.5px] text-muted">Quién puede entrar a la app</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {data.users.map((account) => (
              <div key={account.id} className="flex items-center gap-3 rounded-2xl bg-cream-50 px-3.5 py-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: account.color }}
                >
                  {account.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-ink">
                    {account.name}
                    {account.id === user?.id && (
                      <span className="ml-1.5 text-[10.5px] font-semibold text-brand-600">(tú)</span>
                    )}
                  </p>
                  <p className="truncate text-[11.5px] text-muted">{account.email}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-cream-50 px-3.5 py-3">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              Los correos y contraseñas se configuran en las variables del servidor
              (<code className="rounded bg-white px-1">USER1_EMAIL</code>,{' '}
              <code className="rounded bg-white px-1">USER2_EMAIL</code>). Cambiarlas allí y
              reiniciar actualiza el acceso.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={async () => {
              await logout();
            }}
            className="mt-3 w-full"
          >
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </Button>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <Sparkles className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-[13.5px] font-bold text-ink">Inteligencia artificial</p>
                <p className="text-[11.5px] text-muted">Tickets, recetas y consejos</p>
              </div>
            </div>
            {data.aiEnabled ? (
              <Badge tone="good">
                <CheckCircle2 className="h-3 w-3" /> Activa
              </Badge>
            ) : (
              <Badge tone="warn">Sin configurar</Badge>
            )}
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between rounded-xl bg-cream-50 px-3.5 py-2.5">
              <span className="text-[11.5px] font-semibold text-muted">Proveedor</span>
              <span className="text-[12px] font-bold text-ink">
                {providerLabels[data.aiProvider] ?? data.aiProvider}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-cream-50 px-3.5 py-2.5">
              <span className="text-[11.5px] font-semibold text-muted">Modelo</span>
              <span className="max-w-[200px] truncate text-[12px] font-bold text-ink">
                {data.aiModel || '—'}
              </span>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-line bg-white p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
              <KeyRound className="h-3.5 w-3.5" /> Cómo activarla
            </p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              En Coolify, agrega estas variables de entorno y reinicia:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-ink px-3 py-2.5 text-[10.5px] leading-relaxed text-cream-100">
{`AI_PROVIDER=gemini
AI_API_KEY=tu_clave
AI_MODEL=gemini-3.5-flash-lite`}
            </pre>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted/80">
              Gemini tiene capa gratuita en Google AI Studio. También funciona OpenAI, OpenCode Go o
              cualquier endpoint compatible.
            </p>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cream-200 text-muted">
              <Database className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[13.5px] font-bold text-ink">Datos</p>
              <p className="text-[11.5px] text-muted">Todo vive en su servidor</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-cream-50 p-3 text-center">
              <p className="font-display text-[22px] leading-none">{data.counts.purchases}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted">Compras</p>
            </div>
            <div className="rounded-2xl bg-cream-50 p-3 text-center">
              <p className="font-display text-[22px] leading-none">{data.counts.items}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted">Productos</p>
            </div>
            <div className="rounded-2xl bg-cream-50 p-3 text-center">
              <p className="font-display text-[22px] leading-none">{data.counts.inventory}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted">En despensa</p>
            </div>
          </div>

          <a href="/api/settings/export.csv" className="mt-3 block">
            <Button variant="secondary" className="w-full">
              <Download className="h-4 w-4" /> Descargar compras en CSV
            </Button>
          </a>

          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-cream-50 px-3.5 py-3">
            <Server className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-ink">Base de datos y fotos</p>
              <p className="mt-0.5 break-all text-[10.5px] leading-relaxed text-muted">
                {data.ticketStorage}
              </p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted/80">
                Monta un volumen persistente en Coolify para no perder nada al actualizar.
              </p>
            </div>
          </div>
          <p className="mt-3 text-center text-[10px] text-muted/60">Casa v1.0 · MXN</p>
        </Card>
      </div>
    </div>
  );
}

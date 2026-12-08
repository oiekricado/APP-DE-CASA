import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChefHat, Eye, EyeOff, Home, PiggyBank, ScanLine } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { ApiError } from '../lib/api';
import { Button, Field, Input } from '../components/ui';

const features = [
  { icon: ScanLine, title: 'Foto al ticket', text: 'La IA lee tu ticket y llena todo por ti.' },
  { icon: ChefHat, title: 'Recetas con lo que hay', text: 'Cocina con tu despensa, sin desperdiciar.' },
  { icon: PiggyBank, title: 'Ahorro de verdad', text: 'Precios, tiendas y fugas de dinero, claras.' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      {/* Panel de marca */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-600 px-7 py-8 text-cream-100 lg:flex lg:w-[46%] lg:px-12 lg:py-12">
        <div className="grain pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
            <Home className="h-5 w-5" strokeWidth={2.4} />
          </span>
          <span className="font-display text-2xl font-semibold">
            casa<span className="text-amber-400">.</span>
          </span>
        </div>

        <div className="relative mt-10 hidden max-w-md lg:block">
          <h1 className="font-display text-[42px] leading-[1.08] text-white">
            La casa se lleva mejor <span className="text-amber-400">en pareja</span>.
          </h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-cream-200/85">
            Un solo lugar para las compras, la despensa, las recetas y el dinero del hogar.
          </p>

          <div className="mt-9 space-y-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                    <Icon className="h-5 w-5 text-amber-400" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{feature.title}</p>
                    <p className="text-[13px] leading-relaxed text-cream-200/75">{feature.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative mt-10 text-[11.5px] font-medium tracking-wide text-cream-200/60">
          Hecho para nuestro hogar · MXN
        </p>
      </section>

      {/* Formulario */}
      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-cream-100">
                <Home className="h-5 w-5" strokeWidth={2.4} />
              </span>
              <span className="font-display text-2xl font-semibold">
                casa<span className="text-clay-500">.</span>
              </span>
            </div>
            <h1 className="mt-6 font-display text-[30px] leading-tight">Bienvenido a casa</h1>
            <p className="mt-1.5 text-sm text-muted">Entra para seguir cuidando el hogar.</p>
          </div>

          <div className="hidden lg:block">
            <h2 className="font-display text-[32px] leading-tight">Hola de nuevo</h2>
            <p className="mt-1.5 text-sm text-muted">Entra para seguir cuidando el hogar.</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="bg-white"
              />
            </Field>

            <Field label="Contraseña" htmlFor="password">
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  className="bg-white pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-xl p-2 text-muted transition hover:text-ink"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </Field>

            {error && (
              <p className="rounded-2xl bg-[#FBEDE8] px-4 py-3 text-[13px] font-semibold text-[#A85333]">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full">
              Entrar <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-muted">
            Acceso privado para los dos. Si olvidaste tu contraseña, pídele a tu pareja que la cambie en
            las variables del servidor.
          </p>
        </div>
      </section>
    </div>
  );
}

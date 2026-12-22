import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  Home,
  LayoutGrid,
  Package,
  PiggyBank,
  Plus,
  Settings,
  ShoppingBasket,
  LogOut,
  Target,
  Wallet,
  Zap,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { cn, dateLong, greeting, todayISO } from '../lib/format';
import { Button } from './ui';

const navItems = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/compras', label: 'Compras', icon: ShoppingBasket },
  { to: '/despensa', label: 'Despensa', icon: Package },
  { to: '/recetas', label: 'Recetas', icon: ChefHat },
  { to: '/recetario', label: 'Recetario', icon: BookOpen },
  { to: '/personal', label: 'Personal', icon: Wallet },
  { to: '/servicios', label: 'Servicios', icon: Zap },
  { to: '/metas', label: 'Metas', icon: Target },
  { to: '/estadisticas', label: 'Estadísticas', icon: BarChart3 },
  { to: '/ahorro', label: 'Ahorro', icon: PiggyBank },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
];

const mobileNav = [
  { to: '/', label: 'Inicio', icon: Home, exact: true },
  { to: '/compras', label: 'Compras', icon: ShoppingBasket },
  { to: '/despensa', label: 'Despensa', icon: Package },
  { to: '/mas', label: 'Más', icon: LayoutGrid },
];

const morePaths = ['/recetas', '/recetario', '/personal', '/servicios', '/metas', '/estadisticas', '/ahorro', '/ajustes', '/mas'];

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-cream-100 shadow-soft">
        <Home className="h-[18px] w-[18px]" strokeWidth={2.4} />
      </span>
      {!compact && (
        <span className="font-display text-[22px] font-semibold leading-none tracking-tight text-ink">
          casa<span className="text-clay-500">.</span>
        </span>
      )}
    </Link>
  );
}

function useIsActive() {
  const { pathname } = useLocation();
  return (to: string) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);
}

function AvatarMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  if (!user) return null;
  const initial = user.name.trim().charAt(0).toUpperCase() || '?';

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-2.5 shadow-sm transition hover:border-brand-200 hover:shadow"
        aria-label="Menú de cuenta"
      >
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white"
          style={{ backgroundColor: user.color }}
        >
          {initial}
        </span>
        <span className="hidden text-sm font-semibold text-ink sm:block">{user.name}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 max-h-[calc(100dvh-6rem)] w-60 origin-top-right overflow-y-auto rounded-3xl border border-line bg-white p-2 shadow-lift animate-fade-up">
            <div className="rounded-2xl bg-cream-50 px-3 py-2.5">
              <p className="text-sm font-bold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <div className="mt-1.5 space-y-0.5">
              <Link
                to="/recetario"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <BookOpen className="h-4 w-4 text-muted" /> Recetario
              </Link>
              <Link
                to="/personal"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <Wallet className="h-4 w-4 text-muted" /> Personal
              </Link>
              <Link
                to="/servicios"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <Zap className="h-4 w-4 text-muted" /> Servicios
              </Link>
              <Link
                to="/metas"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <Target className="h-4 w-4 text-muted" /> Metas
              </Link>
              <Link
                to="/estadisticas"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <BarChart3 className="h-4 w-4 text-muted" /> Estadísticas
              </Link>
              <Link
                to="/ahorro"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <PiggyBank className="h-4 w-4 text-muted" /> Ahorro
              </Link>
              <Link
                to="/ajustes"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream-100"
              >
                <Settings className="h-4 w-4 text-muted" /> Ajustes
              </Link>
              <button
                onClick={async () => {
                  setOpen(false);
                  await logout();
                  navigate('/login');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#B4472C] transition hover:bg-[#FBEDE8]"
              >
                <LogOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const isActive = useIsActive();
  const { pathname } = useLocation();
  const firstName = user?.name.split(' ')[0] ?? '';
  const moreActive = morePaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  return (
    <div className="min-h-dvh">
      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col border-r border-line/70 bg-cream-50/80 px-5 py-6 backdrop-blur-xl lg:flex">
        <Wordmark />

        <div className="mt-8">
          <Link to="/compras/nueva">
            <Button className="w-full" size="lg">
              <Plus className="h-5 w-5" /> Nueva compra
            </Button>
          </Link>
        </div>

        <nav className="mt-8 flex flex-1 flex-col gap-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14.5px] font-semibold transition',
                  active
                    ? 'bg-white text-brand-700 shadow-soft'
                    : 'text-muted hover:bg-white/70 hover:text-ink',
                )}
              >
                <Icon
                  className={cn(
                    'h-[19px] w-[19px] transition',
                    active ? 'text-brand-500' : 'text-muted/80 group-hover:text-ink',
                  )}
                  strokeWidth={active ? 2.4 : 2}
                />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="rounded-3xl bg-brand-500 p-4 text-cream-100 shadow-soft">
          <p className="font-display text-lg leading-tight">Cocinen con lo que hay</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-cream-200/90">
            Genera recetas con tu despensa y evita tirar comida.
          </p>
          <Link
            to="/recetas"
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/25"
          >
            <ChefHat className="h-3.5 w-3.5" /> Ver recetas
          </Link>
        </div>
      </aside>

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-cream-100/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <Wordmark />
            </div>

            <div className="hidden lg:block">
              <p className="text-xs font-medium text-muted first-letter:uppercase">{dateLong(todayISO())}</p>
              <p className="text-[17px] font-semibold text-ink">
                {greeting()}, {firstName}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Link to="/compras/nueva" className="hidden lg:block">
                <Button variant="secondary" size="sm">
                  <Plus className="h-4 w-4" /> Agregar compra
                </Button>
              </Link>
              <AvatarMenu />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 lg:px-8 lg:pb-14 lg:pt-7">
          <Outlet />
        </main>
      </div>

      {/* Navegación móvil */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-cream-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pb-1.5 pt-2">
          {mobileNav.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = item.to === '/' ? isActive('/') : isActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10.5px] font-bold transition',
                  active ? 'text-brand-600' : 'text-muted',
                )}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                {item.label}
              </NavLink>
            );
          })}

          <div className="flex justify-center">
            <Link
              to="/compras/nueva"
              className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-white shadow-lift ring-4 ring-cream-100 transition active:scale-95"
              aria-label="Agregar compra"
            >
              <Plus className="h-6 w-6" strokeWidth={2.6} />
            </Link>
          </div>

          {mobileNav.slice(2).map((item) => {
            const Icon = item.icon;
            const active = item.to === '/mas' ? moreActive : isActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10.5px] font-bold transition',
                  active ? 'text-brand-600' : 'text-muted',
                )}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

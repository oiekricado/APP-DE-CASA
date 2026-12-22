import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Home } from 'lucide-react';
import { useAuth } from './lib/auth';
import Layout from './components/Layout';
import { PageLoader } from './components/ui';

const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const NewPurchase = lazy(() => import('./pages/NewPurchase'));
const Purchases = lazy(() => import('./pages/Purchases'));
const Pantry = lazy(() => import('./pages/Pantry'));
const Recipes = lazy(() => import('./pages/Recipes'));
const Cookbook = lazy(() => import('./pages/Cookbook'));
const Stats = lazy(() => import('./pages/Stats'));
const Savings = lazy(() => import('./pages/Savings'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const Personal = lazy(() => import('./pages/Personal'));
const Services = lazy(() => import('./pages/Services'));
const Goals = lazy(() => import('./pages/Goals'));
const More = lazy(() => import('./pages/More'));

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream-100">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-brand-500 text-cream-100 shadow-soft">
          <Home className="h-7 w-7" strokeWidth={2.3} />
        </div>
        <p className="font-display text-2xl text-ink">
          casa<span className="text-clay-500">.</span>
        </p>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <p className="font-display text-6xl text-brand-500">404</p>
      <h1 className="mt-3 text-xl font-semibold">Esta página no existe</h1>
      <a href="/" className="mt-4 text-sm font-bold text-brand-600 underline underline-offset-4">
        Volver al inicio
      </a>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <Splash />;

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

        <Route element={user ? <Layout /> : <Navigate to="/login" replace />}>
          <Route index element={<Dashboard />} />
          <Route path="compras" element={<Purchases />} />
          <Route path="compras/nueva" element={<NewPurchase />} />
          <Route path="despensa" element={<Pantry />} />
          <Route path="recetas" element={<Recipes />} />
          <Route path="recetario" element={<Cookbook />} />
          <Route path="estadisticas" element={<Stats />} />
          <Route path="ahorro" element={<Savings />} />
          <Route path="personal" element={<Personal />} />
          <Route path="servicios" element={<Services />} />
          <Route path="metas" element={<Goals />} />
          <Route path="mas" element={<More />} />
          <Route path="ajustes" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

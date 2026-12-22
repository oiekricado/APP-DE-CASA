import { Link } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ChevronRight,
  LayoutGrid,
  PiggyBank,
  Settings,
  Target,
  Wallet,
  Zap,
} from 'lucide-react';
import { Card } from '../components/ui';

const sections = [
  {
    to: '/recetario',
    title: 'Recetario',
    description: 'Tus platillos y lo que falta para cocinarlos.',
    icon: BookOpen,
    bg: 'bg-[#F7EBDD]',
    text: 'text-[#A06A33]',
  },
  {
    to: '/recetas',
    title: 'Recetas con IA',
    description: 'Ideas generadas con lo que hay en tu despensa.',
    icon: ChefHat,
    bg: 'bg-[#FBE6EF]',
    text: 'text-[#A94D75]',
  },
  {
    to: '/personal',
    title: 'Gastos personales',
    description: 'Lo que cada uno gasta por su cuenta.',
    icon: Wallet,
    bg: 'bg-[#E4EEF9]',
    text: 'text-[#3A6B9E]',
  },
  {
    to: '/servicios',
    title: 'Servicios',
    description: 'Agua, luz, internet y vencimientos.',
    icon: Zap,
    bg: 'bg-amber-100',
    text: 'text-amber-600',
  },
  {
    to: '/metas',
    title: 'Metas de ahorro',
    description: 'Planes con IA para lograr sus metas.',
    icon: Target,
    bg: 'bg-brand-50',
    text: 'text-brand-600',
  },
  {
    to: '/estadisticas',
    title: 'Estadísticas',
    description: 'Precios, tiendas y tendencias.',
    icon: BarChart3,
    bg: 'bg-[#E9E8F8]',
    text: 'text-[#5A55A5]',
  },
  {
    to: '/ahorro',
    title: 'Ahorro',
    description: 'Dónde se va el dinero y qué ajustar.',
    icon: PiggyBank,
    bg: 'bg-[#E4F3E9]',
    text: 'text-[#2C7A4B]',
  },
  {
    to: '/ajustes',
    title: 'Ajustes',
    description: 'Presupuesto, cuentas e IA.',
    icon: Settings,
    bg: 'bg-cream-200',
    text: 'text-muted',
  },
];

export default function More() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[26px] leading-tight">Más</h1>
        <p className="mt-0.5 text-[13px] text-muted">Todo lo que complementa el día a día de la casa.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.to} to={section.to}>
              <Card className="flex h-full items-center gap-3.5 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${section.bg} ${section.text}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-ink">{section.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{section.description}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted/60" />
              </Card>
            </Link>
          );
        })}
      </div>

      <Card className="flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <LayoutGrid className="h-5 w-5" />
        </span>
        <p className="text-[11.5px] leading-relaxed text-muted">
          En el celular, esta pantalla concentra los apartados que no están en la barra inferior.
        </p>
      </Card>
    </div>
  );
}

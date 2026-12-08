import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, currentMonth, monthLabel, shiftMonth } from '../lib/format';

export default function MonthSwitcher({
  month,
  onChange,
  className,
}: {
  month: string;
  onChange: (month: string) => void;
  className?: string;
}) {
  const isCurrent = month === currentMonth();
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, -1))}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white text-muted transition hover:text-ink"
        aria-label="Mes anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="min-w-[140px] text-center">
        <p className="text-[13.5px] font-bold text-ink">{monthLabel(month)}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(shiftMonth(month, 1))}
        disabled={month >= currentMonth()}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white text-muted transition hover:text-ink disabled:opacity-40"
        aria-label="Mes siguiente"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      {!isCurrent && (
        <button
          type="button"
          onClick={() => onChange(currentMonth())}
          className="ml-0.5 rounded-xl px-2.5 py-2 text-xs font-bold text-brand-600 transition hover:bg-brand-50"
        >
          Hoy
        </button>
      )}
    </div>
  );
}

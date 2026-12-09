import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  Check,
  ImagePlus,
  Info,
  Loader2,
  PencilLine,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { compressImage } from '../lib/image';
import type { ReceiptDraft } from '../lib/types';
import { Button, Card } from './ui';

export default function ReceiptScanner({
  aiEnabled,
  onResult,
  onManual,
  showHeader = true,
  bare = false,
  title = 'Foto al ticket',
  subtitle = 'Toma la foto completa, con buena luz y sin sombras. La IA lee la tienda, la fecha, el total y los productos.',
  manualLabel = 'Capturar a mano',
}: {
  aiEnabled: boolean;
  onResult: (draft: ReceiptDraft, image: string) => void;
  onManual?: () => void;
  showHeader?: boolean;
  bare?: boolean;
  title?: string;
  subtitle?: string;
  manualLabel?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiDisabled, setAiDisabled] = useState(false);
  const showAiDisabled = aiDisabled || !aiEnabled;
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  async function analyze(image: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await api.scanReceipt(image);
      onResult(response.draft, image);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ai_disabled') {
        setAiDisabled(true);
      }
      setError(err instanceof Error ? err.message : 'No pudimos leer el ticket.');
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const image = await compressImage(file);
      setPreview(image);
      await analyze(image);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'No pudimos leer el ticket.');
    }
  }

  const content: ReactNode = (
    <>
      {showHeader && (
        <div className="relative bg-gradient-to-br from-brand-600 to-brand-800 px-5 py-6 text-cream-100">
          <div className="grain pointer-events-none absolute inset-0 opacity-25" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <Sparkles className="h-5 w-5 text-amber-400" />
            </span>
            <div>
              <h2 className="font-display text-[23px] leading-tight text-white">{title}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-cream-200/80">{subtitle}</p>
            </div>
          </div>
        </div>
      )}

      <div className="p-4 sm:p-5">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFile}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />

        {preview ? (
          <div className="relative overflow-hidden rounded-2xl border border-line bg-cream-100">
            <img src={preview} alt="Ticket" className="max-h-[360px] w-full object-contain" />
            {busy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/55 text-white backdrop-blur-[1px]">
                <Loader2 className="h-7 w-7 animate-spin" />
                <p className="text-sm font-bold">Leyendo el ticket…</p>
                <p className="text-[11px] text-white/70">Suele tardar entre 5 y 20 segundos</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-cream-50 px-4 py-9 text-center">
            <ImagePlus className="h-8 w-8 text-muted/60" />
            <p className="mt-2 text-sm font-bold text-ink">Aún no hay foto</p>
            <p className="mt-0.5 text-[12px] text-muted">JPG, PNG o WebP · se comprime antes de subir</p>
          </div>
        )}

        {busy ? (
          <p className="mt-4 flex items-center justify-center gap-2 text-[13px] font-semibold text-brand-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Procesando con IA…
          </p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button onClick={() => cameraRef.current?.click()} size="lg">
              <Camera className="h-5 w-5" /> {preview ? 'Tomar otra foto' : 'Tomar foto'}
            </Button>
            <Button variant="secondary" size="lg" onClick={() => galleryRef.current?.click()}>
              <Upload className="h-4 w-4" /> Elegir de galería
            </Button>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#FBEDE8] px-3.5 py-3 text-[12.5px] font-semibold text-[#A85333]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
          </div>
        )}
        {error && preview && !busy && (
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => analyze(preview)}>
            <RefreshCw className="h-3.5 w-3.5" /> Reintentar con esta foto
          </Button>
        )}

        {showAiDisabled && (
          <div className="mt-4 rounded-2xl bg-amber-100/70 p-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-amber-600">
              <Info className="h-4 w-4" /> La IA no está configurada
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-amber-600/90">
              Agrega <code className="rounded bg-white/60 px-1">AI_API_KEY</code> en las variables del
              servidor y reinicia la app. Mientras tanto, puedes capturar el gasto a mano.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {onManual && (
                <Button size="sm" onClick={onManual}>
                  <PencilLine className="h-4 w-4" /> {manualLabel}
                </Button>
              )}
              <Link to="/ajustes">
                <Button size="sm" variant="secondary">
                  Ver ajustes
                </Button>
              </Link>
            </div>
          </div>
        )}

        <p className="mt-4 flex items-center gap-1.5 text-[11.5px] leading-snug text-muted">
          <Check className="h-3.5 w-3.5 shrink-0 text-brand-500" />
          Tus fotos se guardan en tu servidor, no en servicios externos.
        </p>
      </div>
    </>
  );

  if (bare) return <div>{content}</div>;
  return <Card className="overflow-hidden">{content}</Card>;
}

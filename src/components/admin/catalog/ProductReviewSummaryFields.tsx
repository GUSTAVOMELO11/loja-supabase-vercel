import { useEffect, useId, useRef, useState } from 'react';
import type { Product } from '@/lib/product-types';
import { countLabel, formatCount, formatRating, reviewSummarySchema, shownReviewSummary, type ProductReviewSummary } from '@/lib/product-reviews';
import { inputCls } from '../product-form-shared';

type Props = {
  product: Pick<Product, 'reviews' | 'reviews_meta' | 'display'>;
  disabled?: boolean;
  onChange: (summary: ProductReviewSummary) => void;
};

/** Preserve decimal typing until blur. Native validity prevents saving an incomplete/invalid value. */
function SummaryNumber({ label, value, rating = false, disabled, onChange }: { label: string; value: number; rating?: boolean; disabled: boolean; onChange: (value: number) => void }) {
  const formatted = rating ? value.toFixed(1) : String(value);
  const [text, setText] = useState(formatted);
  const [error, setError] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  const message = rating ? 'Informe uma nota entre 0 e 5, com até uma casa decimal.' : 'Informe uma quantidade inteira entre 0 e 10.000.000.';
  const valid = (raw: string) => (rating ? /^\d+(?:[.,]\d)?$/ : /^\d+$/).test(raw) && Number(raw.replace(',', '.')) <= (rating ? 5 : 10_000_000);
  useEffect(() => { setText(formatted); setError(''); ref.current?.setCustomValidity(''); }, [formatted, disabled]);
  return <div className="min-w-0 space-y-1 text-xs font-medium">
    <label htmlFor={id} className="block">{label}</label>
    <input id={id} ref={ref} value={text} type="text" inputMode={rating ? 'decimal' : 'numeric'} maxLength={rating ? 4 : 8} required disabled={disabled} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className={`${inputCls} disabled:bg-muted/40 disabled:text-muted-foreground`}
      onChange={event => { const raw = event.target.value; setText(raw); event.target.setCustomValidity(valid(raw) ? '' : message); setError(''); }}
      onInvalid={() => setError(message)}
      onKeyDown={event => { if (event.key === 'Enter' && valid(text)) onChange(Number(text.replace(',', '.'))); }}
      onBlur={event => {
        if (!valid(text)) { event.target.setCustomValidity(message); setError(message); return; }
        const next = Number(text.replace(',', '.'));
        event.target.setCustomValidity(''); setError(''); setText(rating ? next.toFixed(1) : String(next)); onChange(next);
      }} />
    {error && <span id={`${id}-error`} role="alert" className="block text-[11px] text-destructive">{error}</span>}
  </div>;
}

/** Only the current product draft; opening the controls never creates a manual override. */
export function ProductReviewSummaryFields({ product, disabled = false, onChange }: Props) {
  const summary = shownReviewSummary(product);
  const saved = reviewSummarySchema.safeParse(product.display?.review_summary);
  const current: ProductReviewSummary = saved.success ? saved.data : { source: 'auto', rating: summary.rating, count: summary.count };
  return <div className="space-y-3 rounded-xl border border-border bg-surface/40 p-3">
    <label className="flex items-center gap-2 text-xs font-semibold">
      <input type="checkbox" checked={summary.manual} disabled={disabled} className="accent-primary" onChange={event => onChange({ ...current, source: event.target.checked ? 'manual' : 'auto' })} />
      Definir nota e quantidade manualmente
    </label>
    <div className="grid gap-3 sm:grid-cols-2">
      <SummaryNumber label="Nota média exibida" rating value={summary.rating} disabled={disabled || !summary.manual} onChange={rating => onChange({ ...current, rating })} />
      <SummaryNumber label="Quantidade de avaliações exibida" value={summary.count} disabled={disabled || !summary.manual} onChange={count => onChange({ ...current, count })} />
    </div>
    <p className="text-xs" aria-live="polite">Exibido na página: <strong>{formatRating(summary.rating)} · {formatCount(summary.count)} {countLabel(summary.count)}</strong></p>
    <p className="text-[11px] leading-relaxed text-muted-foreground">A mesma nota e quantidade aparecem abaixo do nome e na seção de avaliações. Salve o produto para aplicar. {summary.manual ? 'Comentários e fotos são preservados. O gráfico por estrelas fica oculto no modo manual.' : 'Modo automático: calculado pelas avaliações visíveis cadastradas neste produto.'}</p>
  </div>;
}

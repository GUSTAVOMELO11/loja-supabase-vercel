import { useEffect, useId, useState, type CSSProperties, type FormEvent } from 'react';
import { COLLECTION_SORT_OPTIONS, collectionPriceCents, type AppliedCollectionFilters, type CollectionFiltersConfig, type CollectionSort, resolveCollectionFilters } from '@/lib/collection-filters';
import './collection-filters.css';

export function CollectionFilters({ config, onApply, onClear, active = false }: {
  config: CollectionFiltersConfig; onApply: (filters: AppliedCollectionFilters) => void; onClear: () => void; active?: boolean;
}) {
  const c = resolveCollectionFilters(config);
  const titleId = useId(), errorId = useId();
  const [sort, setSort] = useState(c.default_sort);
  const [min, setMin] = useState(''), [max, setMax] = useState('');
  const [error, setError] = useState('');
  const reset = () => { setSort(c.default_sort); setMin(''); setMax(''); setError(''); };
  useEffect(() => { setSort(c.default_sort); setMin(''); setMax(''); setError(''); }, [c.default_sort, c.show_price, c.show_sort]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const lower = c.show_price ? collectionPriceCents(min) : null;
    const upper = c.show_price ? collectionPriceCents(max) : null;
    if (Number.isNaN(lower) || Number.isNaN(upper)) { setError('Digite preços válidos, como 99,90.'); return; }
    if (lower !== null && upper !== null && lower > upper) { setError('O preço máximo deve ser maior ou igual ao mínimo.'); return; }
    setError('');
    onApply({ sort: c.show_sort ? sort : c.default_sort, min: lower, max: upper });
  };
  const vars = {
    '--cf-bg': c.background, '--cf-text': c.text || 'var(--foreground)', '--cf-border': c.border || 'var(--border)',
    '--cf-button': c.button_bg || 'var(--primary)', '--cf-button-text': c.button_text,
    '--cf-radius': `${c.radius}px`, '--cf-button-radius': `${c.button_radius}px`,
  } as CSSProperties;
  return <form className="collection-filters" aria-labelledby={titleId} style={vars} onSubmit={submit} noValidate>
    <h2 id={titleId} className="collection-filters__title">{c.title}</h2>
    {c.show_sort && <label className="collection-filters__field"><span>Ordenar por</span>
      <select aria-label="Ordenar por" value={sort} onChange={event => setSort(event.target.value as CollectionSort)}>
        {COLLECTION_SORT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>}
    {c.show_price && <fieldset className="collection-filters__price"><legend>Faixa de preço</legend>
      <div className="collection-filters__range">
        <label className="collection-filters__field"><span>Mínimo</span><input aria-label="Preço mínimo" aria-invalid={!!error} aria-describedby={error ? errorId : undefined} type="text" inputMode="decimal" placeholder="R$ 0" value={min} onChange={event => { setMin(event.target.value); setError(''); }} /></label>
        <label className="collection-filters__field"><span>Máximo</span><input aria-label="Preço máximo" aria-invalid={!!error} aria-describedby={error ? errorId : undefined} type="text" inputMode="decimal" placeholder="R$ 500" value={max} onChange={event => { setMax(event.target.value); setError(''); }} /></label>
      </div>
    </fieldset>}
    {error && <p id={errorId} role="alert" className="collection-filters__error">{error}</p>}
    <button type="submit" data-store-button className="collection-filters__apply">{c.button_label}</button>
    {(active || min || max || sort !== c.default_sort) && <button type="button" className="collection-filters__clear" onClick={() => { reset(); onClear(); }}>Limpar filtros</button>}
  </form>;
}

import { useId, useState } from 'react';
import { Info, Package, Search, X } from 'lucide-react';
import { sizedImage } from '@/lib/media-url';

export type UtmifyProduct = { id: string; name: string; image?: string | undefined };

export function UtmifyProductThumbnail({ url }: { url?: string | undefined }) {
  const [failed, setFailed] = useState<string>();
  return <span className="utmify-product-symbol" aria-hidden="true">{url && failed !== url ? <img src={sizedImage(url, 240)} alt="" loading="lazy" width={32} height={34} onError={() => setFailed(url)} /> : <Package size={20} />}</span>;
}

export function utmifyProductName(name: string) {
  const marker = ' — interno: ';
  const position = name.indexOf(marker);
  return position < 0 ? { title: name, internal: '' } : { title: name.slice(0, position), internal: name.slice(position + marker.length) };
}

export function UtmifyProductPicker({ products, value, onChange }: { products: UtmifyProduct[]; value: string[]; onChange: (ids: string[]) => void }) {
  const headingId = useId();
  const [query, setQuery] = useState('');
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const shown = products.filter(product => normalize(product.name).includes(normalize(query.trim())));
  return <section className="utmify-products" aria-labelledby={headingId}>
    <div className="utmify-section-heading"><h3 id={headingId}>Produtos desta dashboard</h3><span className="utmify-count" aria-live="polite">{value.length ? `${value.length} ${value.length === 1 ? 'produto selecionado' : 'produtos selecionados'}` : 'Todos os produtos'}</span></div>
    <label className="utmify-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Buscar produto" placeholder="Buscar produto..." value={query} onChange={event => setQuery(event.target.value)} /></label>
    {value.length > 0 && <div className="utmify-product-chips" aria-label="Produtos selecionados">
      {value.map(id => {
        const name = utmifyProductName(products.find(product => product.id === id)?.name ?? 'Produto indisponível').title;
        return <button key={id} type="button" className="utmify-product-chip" aria-label={`Remover ${name}`} onClick={() => onChange(value.filter(selected => selected !== id))}><span>{name}</span><X size={14} aria-hidden="true" /></button>;
      })}
    </div>}
    <div className="utmify-product-list" role="group" aria-label="Lista de produtos">
      {!shown.length && <p className="utmify-empty">{products.length ? 'Nenhum produto encontrado.' : 'Nenhum produto cadastrado nesta loja.'}</p>}
      {shown.map(product => {
        const name = utmifyProductName(product.name);
        const selected = value.includes(product.id);
        return <label key={product.id} className="utmify-product-row" data-selected={selected}>
          <input type="checkbox" checked={selected} aria-label={name.title} onChange={event => onChange(event.target.checked ? [...value, product.id] : value.filter(id => id !== product.id))} />
          <UtmifyProductThumbnail url={product.image} />
          <span className="utmify-product-name"><strong>{name.title}</strong>{name.internal && <small>Cadastro: {name.internal}</small>}</span>
        </label>;
      })}
    </div>
    <p className="utmify-scope-note"><Info size={15} aria-hidden="true" /><span>Sem produtos selecionados, esta dashboard recebe vendas de todos os produtos.</span></p>
  </section>;
}

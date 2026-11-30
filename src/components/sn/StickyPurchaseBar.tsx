import { useEffect, useRef, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { brl } from '@/lib/format';
import type { resolveStickyPurchase } from '@/lib/sticky-purchase';

export function StickyPurchaseBar({ config: c, price, previous, visible, onBuy, onCart }: {
  config: ReturnType<typeof resolveStickyPurchase>; price: number; previous: number; visible: boolean;
  onBuy: () => void; onCart: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const parent = el.parentElement;
    const measure = () => parent?.style.setProperty('--sticky-space', `${el.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(measure); observer.observe(el); measure();
    return () => { observer.disconnect(); parent?.style.removeProperty('--sticky-space'); };
  }, [c.enabled, c.mobile, c.desktop]);
  if (!c.enabled) return null;
  const vars = {
    '--sticky-bg': c.background, '--sticky-button-bg': c.button_bg, '--sticky-button-color': c.button_color,
    '--sticky-price-color': c.price_color, '--sticky-compare-color': c.compare_color,
    '--sticky-height': `${c.height}px`, '--sticky-x': `${c.padding_x}px`, '--sticky-y': `${c.padding_y}px`,
    '--sticky-gap': `${c.gap}px`, '--sticky-button-height': `${c.button_height}px`,
    '--sticky-button-width': `${c.button_width}px`, '--sticky-radius': `${c.button_radius}px`,
  } as CSSProperties;
  return <div ref={ref} data-sticky-purchase data-mobile={c.mobile} data-desktop={c.desktop} hidden={!visible}
    className="sticky-purchase fixed inset-x-0 bottom-0 z-40 border-t border-border" style={vars}>
    <div className="sticky-purchase-inner mx-auto flex max-w-[1200px] items-center">
      {(c.price_show || c.compare_show) && <div className="min-w-0 flex-1 leading-tight">
        {c.compare_show && previous > price && <p data-font-role="price" className="sticky-purchase-compare line-through" style={{ fontSize: c.compare_size, fontWeight: c.compare_weight }}>{brl(previous)}</p>}
        {c.price_show && <p data-font-role="price" className="sticky-purchase-price" style={{ fontSize: c.price_size, fontWeight: c.price_weight }}>{brl(price)}</p>}
      </div>}
      <Button variant="ghost" className="sticky-purchase-button ml-auto" onClick={c.action === 'cart' ? onCart : onBuy}
        style={{ fontSize: c.button_size, fontWeight: c.button_weight }}>{c.text || (c.action === 'cart' ? 'Adicionar ao Carrinho' : 'Comprar Agora')}</Button>
    </div>
  </div>;
}
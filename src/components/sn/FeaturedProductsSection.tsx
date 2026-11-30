import { canonicalStorefrontHref } from '@/lib/storefront-urls';
import { resolveHomeSectionTypography } from '@/lib/home-sections';
import { useEffect, useState, type CSSProperties } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { brl } from '@/lib/format';
import { featuredProducts, type HomeSection } from '@/lib/home-sections';
import type { HomeProduct } from './SnHome';

export function FeaturedProductsSection({section, products, preview=false}: {section: HomeSection; products: HomeProduct[]; preview?: boolean}) {
  section = resolveHomeSectionTypography(section);
  const items=featuredProducts(section,products);
  const config=section.mobile;
  const [viewport,api]=useEmblaCarousel({loop:items.length>1, align:'center'});
  const [selected,setSelected]=useState(0);
  useEffect(()=>{if(!api)return;const u=()=>setSelected(api.selectedScrollSnap());u();api.on('select',u);api.on('reInit',u);return()=>{api.off('select',u);api.off('reInit',u);};},[api]);
  useEffect(()=>{if(!api||!config.autoplay||items.length<2)return;if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const t=window.setInterval(()=>api.scrollNext(),config.interval);return()=>window.clearInterval(t);},[api,config.autoplay,config.interval,items.length]);
  if(!section.enabled||(!items.length&&!preview))return null;
  const bg=section.section_bg||'#2a0c1f';
  const style={background:bg,textAlign:section.align} as CSSProperties;
  return <section data-editor-section={section.id} data-editor-section-id={section.id} className="relative w-full overflow-hidden pb-10 pt-8" style={style}>
    <div className="relative z-10 mx-auto max-w-xl px-5 md:max-w-2xl">
      {section.show_title&&(section.title||section.highlight)&&<h2 className="font-sn-display font-bold leading-tight" style={{fontSize:section.title_size,color:section.title_color||'#ffffff'}}>
        {section.title}{section.title&&section.highlight?' ':''}{section.highlight&&<span style={{color:section.highlight_color||'#ff9f1c',fontStyle:section.highlight_italic?'italic':'normal'}}>{section.highlight}</span>}
      </h2>}
      {section.show_more&&section.more_label&&<a href={canonicalStorefrontHref(section.more_link||'#')} className="mt-3 inline-block text-lg font-bold italic underline underline-offset-4" style={{color:section.more_color||'#ffffff'}}>{section.more_label}</a>}
      <div className="mt-6">
        {!items.length?<div className="rounded-2xl border border-dashed p-10 text-center text-sm" style={{color:section.title_color||'#ffffff',borderColor:'currentColor'}}>Adicione produtos a esta seção</div>:
        <div ref={viewport} className="overflow-hidden touch-pan-y"><div className="flex">{items.map(p=><div key={p.id} className="min-w-0 shrink-0 grow-0 basis-full px-1"><ProductSlide product={p} section={section}/></div>)}</div></div>}
      </div>
      {items.length>1&&(config.arrows||config.dots)&&<div className="mt-6 flex items-center justify-center gap-3">
        {config.arrows&&<button type="button" aria-label="Produto anterior" onClick={()=>api?.scrollPrev()} className="p-1" style={{color:section.gradient_from||'#e0337a'}}><ChevronLeft size={26}/></button>}
        {config.dots&&<div className="flex flex-wrap justify-center gap-2.5">{items.map((p,i)=><button key={p.id} type="button" aria-label={`Ir para produto ${i+1}`} aria-current={selected===i} onClick={()=>api?.scrollTo(i)} className="size-4 rounded-full transition-opacity" style={{background:section.gradient_from||'#e0337a',opacity:selected===i?0.35:0.85}}/>)}</div>}
        {config.arrows&&<button type="button" aria-label="Próximo produto" onClick={()=>api?.scrollNext()} className="p-1" style={{color:section.gradient_from||'#e0337a'}}><ChevronRight size={26}/></button>}
      </div>}
    </div>
    {section.gradient_enabled!==false&&<div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1" style={{background:`linear-gradient(90deg, ${bg}, ${section.gradient_from||'#e0337a'}, ${section.gradient_to||'#ff9f1c'}, ${bg})`}}/>}
  </section>;
}

function ProductSlide({product,section}: {product: HomeProduct; section: HomeSection}) {
  const image=product.media?.find(m=>m.type==='image')?.url;
  const off=product.previous_price>product.price?Math.round((1-product.price/product.previous_price)*100):0;
  return <div className="rounded-2xl bg-card p-4 text-left text-card-foreground shadow-lg md:p-6">
    <Link to="/produto/$slug" params={{slug:product.slug}} className="block">
      <div className="aspect-square w-full overflow-hidden rounded-xl">{image&&<img src={image} alt={product.title} loading="lazy" className="size-full object-contain"/>}</div>
      <p data-product-title className="mt-4 text-lg font-bold leading-snug md:text-xl">{product.title}</p>
    </Link>
    {off>0&&<p className="mt-3 text-sm text-muted-foreground">De: <span className="line-through">{brl(product.previous_price)}</span></p>}
    <div className="mt-1 flex flex-wrap items-center gap-3"><span data-price className="text-2xl font-bold">{brl(product.price)}</span>{off>0&&<span className="rounded-md bg-sn-sale px-3 py-0.5 text-sm font-bold text-sn-sale-foreground">{off}% OFF</span>}</div>
    <Link data-store-button to="/produto/$slug" params={{slug:product.slug}} className="mt-5 flex w-full items-center justify-center px-4 text-base font-bold uppercase tracking-wide"
      style={{background:section.button_bg||'#6b1240',color:section.button_text||'#ffffff',borderRadius:section.button_radius??8,minHeight:section.button_size??48}}>{section.button_label||'VER MAIS DETALHES'}</Link>
  </div>;
}

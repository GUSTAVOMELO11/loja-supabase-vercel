import { Link } from '@tanstack/react-router';
import { brl } from '@/lib/format';
import type { CardButton, CompleteCardStyle } from '@/lib/home-sections';
import type { StoreSettings } from '@/lib/product-types';
import type { HomeProduct } from './SnHome';
import { CartPremiumCard } from './CartPremiumCard';
import { CompleteProductCard } from './CompleteProductCard';
import { responsiveImage } from '@/lib/media-url';
/** Modelos de card disponíveis; novos modelos entram aqui e no seletor do editor. */
export const PRODUCT_CARD_MODELS = [{id:'model1', label:'Modelo 1 — Atual'}, {id:'model2', label:'Modelo 2 — Minimalista Premium'}, {id:'model3', label:'Modelo 3 — Carrinho Premium'}, {id:'model4', label:'Modelo 4 — Card Completo'}] as const;
export type ProductCardModel = typeof PRODUCT_CARD_MODELS[number]['id'];
type CardProps = {product: HomeProduct; compare?: boolean; discount?: boolean; shipping?: boolean; model?: ProductCardModel | undefined; ribbon?: string | undefined; button?: CardButton | undefined; preview?: boolean; store?: StoreSettings | undefined; cardStyle?: CompleteCardStyle | undefined; imageSizes?: string | undefined};
export function HomeProductCard(props: CardProps) {
  if(props.model==='model4')return <CompleteProductCard product={props.product} store={props.store} style={props.cardStyle} compare={props.compare} discount={props.discount} preview={props.preview} imageSizes={props.imageSizes}/>;
  if(props.model==='model3')return <CartPremiumCard product={props.product} button={props.button} preview={props.preview} imageSizes={props.imageSizes}/>;
  return props.model==='model2'?<MinimalistProductCard {...props}/>:<DefaultProductCard {...props}/>;
}
/** Modelo 2 — Minimalista Premium: card vertical claro, imagem em área branca, preço roxo e etiqueta de desconto verde-clara. */
function MinimalistProductCard({ product, compare=true, discount=true, imageSizes }: CardProps) {
  const image=product.media?.find(m=>m.type==='image')?.url;
  const off=product.previous_price>product.price?Math.round((1-product.price/product.previous_price)*100):0;
  const showOld=compare&&off>0;
  return <Link to="/produto/$slug" params={{slug:product.slug}} className="flex h-full flex-col overflow-hidden rounded-2xl border border-sn-line/60 bg-sn-panel transition-shadow hover:shadow-md">
    <div className="flex aspect-[5/4] items-center justify-center bg-card p-4">{image&&<img {...responsiveImage(image, imageSizes)} alt={product.title} loading="lazy" className="size-full object-contain"/>}</div>
    <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-3">
      <p data-product-title className="line-clamp-2 min-h-[2.6em] text-[13.5px] font-semibold leading-[1.3] text-foreground">{product.title}</p>
      <div className="mt-auto pt-2">
        <p data-font-role="price" className="h-4 text-[11.5px] leading-tight text-muted-foreground line-through">{showOld?brl(product.previous_price):''}</p>
        <p data-price className="mt-0.5 text-[19px] font-extrabold leading-tight text-sn-price">{brl(product.price)}</p>
        <div className="mt-2 h-6">{discount&&off>0&&<span className="inline-block rounded-full bg-sn-tag px-2.5 py-1 text-[11px] font-bold leading-none text-sn-tag-foreground">{off}% OFF</span>}</div>
      </div>
    </div>
  </Link>;
}
function DefaultProductCard({ product, compare=true, discount=true, shipping=false, imageSizes }: CardProps) {
  const image=product.media?.find(m=>m.type==='image')?.url;
  const off=product.previous_price>product.price?Math.round((1-product.price/product.previous_price)*100):0;
  return <Link to="/produto/$slug" params={{slug:product.slug}} className="group block overflow-hidden rounded-xl border border-sn-line bg-card">
    <div className="relative aspect-square bg-sn-panel">
      {image&&<img {...responsiveImage(image, imageSizes)} alt={product.title} loading="lazy" className="size-full object-cover transition-transform group-hover:scale-105"/>}
      {discount&&off>0&&<span className="absolute left-2 top-2 rounded-full bg-sn-sale px-2 py-0.5 text-[11px] font-bold text-sn-sale-foreground">↓ {off}%</span>}
    </div>
    <div className="p-3"><p data-product-title className="line-clamp-2 text-[13px] font-medium leading-snug">{product.title}</p>
      <div className="mt-2 flex flex-wrap items-baseline gap-1.5"><span data-price className="text-[15px] font-bold">{brl(product.price)}</span>{compare&&off>0&&<span data-font-role="price" className="text-[11.5px] text-muted-foreground line-through">{brl(product.previous_price)}</span>}</div>
      {shipping&&product.shipping?.options?.length? <p className="mt-2 text-xs text-muted-foreground">{product.shipping.options[0]?.label}</p>:null}
    </div>
  </Link>;
}

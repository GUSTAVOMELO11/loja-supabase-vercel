import { useEffect, useRef, useState, type CSSProperties } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Banknote, CreditCard, ShieldCheck, Wallet, X, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogPortal, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { PixIcon } from './PixIcon';
import { brl } from '@/lib/format';
import type { PaymentMethodsConfig } from '@/lib/payment-methods';
import { findFontFamily, findFontOption, typographyFontsHref } from '@/lib/store-fonts';
import { paymentOptionMethods, paymentOptionRows, paymentOptionPix, resolvePaymentOptions, type ProductPaymentOptionsConfig } from '@/lib/product-payment-options';

type Props={pay:PaymentMethodsConfig;priceCents:number;config?:ProductPaymentOptionsConfig|undefined;legacyVisible?:boolean};
function Icon({id,size,url}:{id:string;size:number;url?:string}) {
 if(url)return <img src={url} alt="" width={size} height={size} className="object-contain"/>;
 if(id==='none')return null;
 if(id==='pix')return <PixIcon size={size} color="currentColor"/>;
 const C=id==='wallet'?Wallet:id==='banknote'?Banknote:id==='shield'?ShieldCheck:CreditCard;
 return <C width={size} height={size} strokeWidth={1.8}/>;
}
export function ProductPaymentOptions({pay,priceCents,config,legacyVisible=true}:Props) {
 const c=resolvePaymentOptions(config); const [open,setOpen]=useState(false); const [active,setActive]=useState<'card'|'pix'>('card'); const [selected,setSelected]=useState(1);
 const trigger=useRef<HTMLButtonElement>(null);
 const methods=paymentOptionMethods(pay,config); const method=methods.includes(active)?active:methods[0];
 const font=findFontFamily(findFontOption(c.list_font).family);
 useEffect(()=>{const href=typographyFontsHref(undefined,[c.list_font]);if(!href||document.querySelector(`link[href="${href}"]`))return;const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);},[c.list_font]);
 if(!c.enabled||!(config?.trigger_show??legacyVisible)||!methods.length)return null;
 const vars:CSSProperties=Object.fromEntries(Object.entries(c).map(([k,v])=>[`--po-${k.replaceAll('_','-')}`,typeof v==='number'?String(v):v])) as CSSProperties;
 const pix=paymentOptionPix(priceCents,pay);
 const promo=c.pix_promo.replaceAll('{desconto}',c.pix_discount_show?pix.discount:'').replaceAll('{valor}',brl(pix.priceCents/100));
 return <div data-editor-section="payment-options" className="payment-options" style={{...vars,marginTop:c.top,marginBottom:c.bottom,alignSelf:c.align==='center'?'center':c.align==='right'?'flex-end':'flex-start',width:c.width==='full'?'100%':c.width==='custom'?`min(100%, ${c.width_px}px)`:'auto',maxWidth:'100%'}}>
  <Button ref={trigger} type="button" variant="outline" className="po-trigger" aria-haspopup="dialog" onClick={()=>{if(c.modal_show)setOpen(true);}} disabled={!c.modal_show} style={{height:c.trigger_height,minHeight:config?.trigger_height,fontSize:c.trigger_size,fontWeight:c.trigger_weight,paddingInline:c.trigger_padding,borderRadius:c.trigger_radius,borderWidth:c.trigger_border_width}}><span className="po-trigger-icon"><Icon id={c.trigger_icon} size={20}/></span><span>{c.trigger_text}</span></Button>
  <Dialog open={open&&c.modal_show} onOpenChange={setOpen}><DialogPortal>
   <DialogPrimitive.Overlay className="po-overlay" style={{...vars,background:`color-mix(in srgb, ${c.overlay_color} ${c.overlay_opacity}%, transparent)`}}/>
   <DialogPrimitive.Content onCloseAutoFocus={event=>{event.preventDefault();trigger.current?.focus();}} aria-describedby="po-description" className="po-modal" style={{...vars,maxWidth:c.modal_width,borderRadius:c.modal_radius,padding:c.modal_padding,gap:c.gap}}>
    <DialogTitle className="po-title" style={{fontSize:c.title_size,fontWeight:c.title_weight,marginBottom:c.title_bottom,paddingRight:c.close_size}}>{c.title}</DialogTitle>
    <DialogDescription id="po-description" className="sr-only">Condições de pagamento para {brl(priceCents/100)}</DialogDescription>
    <DialogPrimitive.Close asChild><Button type="button" variant="ghost" size="icon" aria-label="Fechar opções de pagamento" className="po-close" style={{width:Math.max(32,c.close_size+8),height:Math.max(32,c.close_size+8)}}><X style={{width:c.close_size,height:c.close_size}}/></Button></DialogPrimitive.Close>
    <div role="tablist" aria-label="Formas de pagamento" className="po-tabs" style={{gap:c.tab_gap}}>{methods.map(m=><Button type="button" variant="ghost" role="tab" id={`po-tab-${m}`} aria-controls={`po-panel-${m}`} aria-selected={method===m} key={m} className="po-tab" onClick={()=>setActive(m)} onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const next=methods.find(x=>x!==method)??m;setActive(next);document.getElementById(`po-tab-${next}`)?.focus();}}} style={{borderRadius:c.tab_radius}}><span className="po-tab-icon"><Icon id={m==='card'?c.card_icon:c.pix_icon} size={c.tab_icon_size} url={m==='card'?c.card_icon_url:c.pix_icon_url}/></span>{m==='card'?'Cartão de crédito':'PIX'}</Button>)}</div>
    <div role="tabpanel" id={`po-panel-${method}`} aria-labelledby={`po-tab-${method}`}>
     {method==='card'?<ul className="po-list" style={{fontFamily:font?.stack,fontSize:c.list_size}}>{paymentOptionRows(priceCents,pay,config).map(p=><li key={p.n} className="po-row" data-selected={c.row_selectable&&selected===p.n} style={{paddingBlock:c.row_padding}}>{c.row_selectable?<Button type="button" variant="ghost" className="po-row-choice" aria-pressed={selected===p.n} onClick={()=>setSelected(p.n)}><span>{p.n===1?'À vista':`${p.n}x de ${brl(p.installmentCents/100)}`}</span>{c.total_show&&<span>{c.total_text} {brl(p.totalCents/100)}</span>}</Button>:<><span>{p.n===1?'À vista':`${p.n}x de ${brl(p.installmentCents/100)}`}</span>{c.total_show&&<span>{c.total_text} {brl(p.totalCents/100)}</span>}</>}</li>)}</ul>:<div className="po-pix">
      {c.pix_value_show&&<p data-payment-pix-price className="po-pix-value" style={{fontSize:c.pix_value_size,fontWeight:c.pix_weight}}>{brl(pix.priceCents/100)}</p>}
      <p className="po-pix-promo" style={{fontSize:c.pix_text_size}}>{promo}{c.pix_discount_show&&pix.discount&&!c.pix_promo.includes('{desconto}')&&<> com <strong>{pix.discount}</strong></>}</p>
      {(c.pix_aux||pay.pix.text)&&<div className="po-pix-aux" style={{fontSize:c.pix_text_size}}><Clock3 size={24}/><span>{(c.pix_aux||pay.pix.text).replaceAll('{valor}',brl(pix.priceCents/100)).replaceAll('{desconto}',pix.discount)}</span></div>}
     </div>}
    </div>
   </DialogPrimitive.Content>
  </DialogPortal></Dialog>
 </div>;
}

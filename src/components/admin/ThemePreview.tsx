import { useEffect, useRef, useState } from 'react';
import { SideCart } from '@/components/sn/SideCart';
import { NewCheckout } from '@/components/checkout-new/NewCheckout';
import type { NcSectionKey } from '@/lib/new-checkout';
import { cartPreviewItem } from '@/lib/cart-drawer';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { SnProductPage } from '@/components/sn/SnProductPage';
import { SnHome } from '@/components/sn/SnHome';
import { listAdminPreviewProducts } from '@/lib/admin.functions';
import { findEditorPage, editorPreviewPath } from '@/lib/theme-editor-registry';
import type { StoreSettings } from '@/lib/product-types';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StoreTypography } from '@/components/sn/StoreTypography';
type PreviewState = { store: StoreSettings; pageId: string; productSlug: string; selected: string; device?: 'mobile' | 'desktop' };
export function ThemePreview() {
 const [state,setState]=useState<PreviewState|null>(null); const root=useRef<HTMLDivElement>(null); const nested=useRef<HTMLIFrameElement>(null);
 const flashTimer=useRef<number|undefined>(undefined); const flashedSection=useRef<string|undefined>(undefined);
 const productsFn=useServerFn(listAdminPreviewProducts);
 useEffect(()=>{
  function receive(event:MessageEvent){ if(event.origin!==window.location.origin||event.source!==window.parent||event.data?.type!=='theme-editor:update') return; setState(event.data.state); }
  window.addEventListener('message',receive); window.parent.postMessage({type:'theme-editor:ready'},window.location.origin);
  return ()=>window.removeEventListener('message',receive);
 },[]);
 const {data:products=[]}=useQuery({queryKey:['editor-preview-products',state?.store.id],enabled:!!state?.store.id,queryFn:()=>state?productsFn({data:{store_id:state.store.id}}):Promise.resolve([])});
 const product=state?.productSlug?products.find(p=>p.slug===state.productSlug):products[0];
 const page=findEditorPage(state?.pageId??'home');
 function bindDocument(doc:Document){
  if(!state) return;
  doc.querySelectorAll('[data-editor-selected]').forEach(e=>e.removeAttribute('data-editor-selected'));
  for(const section of page.sections){ const node=doc.querySelector<HTMLElement>(section.selector); if(node){node.dataset['editorSectionId']=section.id;if(section.id===state.selected){node.dataset['editorSelected']='true';}} }
  for(const section of state.store.home?.sections??[]){ const node=Array.from(doc.querySelectorAll<HTMLElement>('[data-editor-section]')).find(el=>el.dataset['editorSection']===section.id);if(node){node.dataset['editorSectionId']=section.id;if(section.id===state.selected)node.dataset['editorSelected']='true';} }
  // Seleção continua marcada (data-editor-selected), mas sem contorno fixo: só um contorno cinza temporário (data-editor-flash).
  let style=doc.getElementById('editor-highlight-style');if(!style){style=doc.createElement('style');style.id='editor-highlight-style';doc.head.append(style);}
  style.textContent='[data-editor-selected]{scroll-margin-top:100px}[data-editor-flash]{outline:1px solid #E5E7EB;outline-offset:-1px;animation:editor-flash-fade 800ms ease-out forwards}@keyframes editor-flash-fade{0%,55%{outline-color:#E5E7EB}100%{outline-color:transparent}}@media (prefers-reduced-motion:reduce){[data-editor-flash]{animation:none}}';
 }
 /** Contorno temporário (~800 ms) na seção clicada; nunca altera a seleção. Cancela o destaque anterior. */
 function flash(el:HTMLElement|null|undefined){
  for(const d of [document,nested.current?.contentDocument])d?.querySelectorAll('[data-editor-flash]').forEach(e=>e.removeAttribute('data-editor-flash'));
  window.clearTimeout(flashTimer.current);
  if(!el)return;
  void el.offsetWidth;el.dataset['editorFlash']='true';
  flashTimer.current=window.setTimeout(()=>el.removeAttribute('data-editor-flash'),820);
 }
 useEffect(()=>{
  if(!state) return;
  bindDocument(document);
  const doc=nested.current?.contentDocument;
  if(doc){bindDocument(doc);if(state.store.checkout?.primary_color)doc.documentElement.style.setProperty('--primary',state.store.checkout.primary_color);}
  if(state.selected!==flashedSection.current){flashedSection.current=state.selected;flash(document.querySelector<HTMLElement>('[data-editor-selected]')??doc?.querySelector<HTMLElement>('[data-editor-selected]'));}
 },[state,product,products]);
 useEffect(()=>{
  function click(event:MouseEvent){
   const target=event.target instanceof Element?event.target:null; if(!target)return;
   const match=target.closest<HTMLElement>('[data-editor-section-id]');
   if(match){flashedSection.current=match.dataset['editorSectionId'];flash(match);}
   if(match)window.parent.postMessage({type:'theme-editor:select',section:match.dataset['editorSectionId'],card:target.closest<HTMLElement>('[data-editor-card-id]')?.dataset['editorCardId']},window.location.origin);
   if(target.closest('a, button[type="submit"], input[type="submit"]')){event.preventDefault();event.stopImmediatePropagation();}
  }
  document.addEventListener('click',click,true); return()=>document.removeEventListener('click',click,true);
 },[]);
 function nestedLoaded(){
  const doc=nested.current?.contentDocument;if(!doc||!state)return;
  const block=(e:Event)=>{const target=e.target instanceof Element?e.target:null;const section=target?.closest<HTMLElement>('[data-editor-section-id]');if(section&&e.type==='click'){flashedSection.current=section.dataset['editorSectionId'];flash(section);}if(section)window.parent.postMessage({type:'theme-editor:select',section:section.dataset['editorSectionId']},window.location.origin);if(e.type==='submit'||target?.closest('a, button')){e.preventDefault();e.stopImmediatePropagation();}};
  doc.addEventListener('click',block,true);doc.addEventListener('submit',block,true);bindDocument(doc);
  const color=state.store.checkout?.primary_color;
  if(color)doc.documentElement.style.setProperty('--primary',color);
 }
 if(!state)return <div className="grid min-h-screen place-items-center bg-background"><Loader2 className="animate-spin text-muted-foreground"/></div>;
 if(page.transactional)return <div className="p-6 text-sm text-muted-foreground">Prévia de pagamento indisponível neste editor. Nenhum pedido ou cobrança será criado.</div>;
 return <div ref={root}>
  {page.id==='tracking'?<main data-store-typography className="mx-auto max-w-lg space-y-5 p-6"><StoreTypography typography={state.store.home?.typography} checkout={state.store.home?.new_checkout}/><h1 className="text-2xl font-semibold">{state.store.tracking_page?.title||'Rastrear meu pedido'}</h1><p>{state.store.tracking_page?.subtitle||'Acompanhe o status da sua compra.'}</p><label className="block text-sm">{state.store.tracking_page?.input_label||'CPF ou e-mail utilizado na compra'}<Input disabled placeholder={state.store.tracking_page?.input_placeholder||'Digite seu CPF ou e-mail'}/></label><Button disabled className="w-full">{state.store.tracking_page?.button_label||'Consultar pedido'}</Button><p className="text-xs text-muted-foreground">{state.store.tracking_page?.security_note||'Confirme sua identidade para consultar a compra.'}</p></main>:page.id==='new-checkout'?<NewCheckout store={state.store} product={product??null} mode="preview" catalog={products} {...(state.selected.startsWith('nc-')?{focus:state.selected.slice(3) as NcSectionKey}:{})}/>:page.id==='home'?<SnHome store={state.store} products={products} bannerDevice={state.device} preview/>:product?<>
   <SnProductPage product={product} store={state.store} editorPreview variantDevice={state.device}/>
   {page.id==='cart'&&<SideCart store={state.store} config={state.store.home?.cart_drawer} open onClose={()=>undefined} preview={cartPreviewItem(product)}/>}
  </>:<div className="p-6 text-sm text-muted-foreground">Nenhum produto disponível para esta página.</div>}
 </div>;
}

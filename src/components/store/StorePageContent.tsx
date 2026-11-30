import type { CSSProperties, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { findFontFamily, findFontOption, typographyFontsHref } from '@/lib/store-fonts';
import { isRichLinkHref, pageHref, type RichNode, type StorePage } from '@/lib/store-pages';
import type { StoreSettings } from '@/lib/product-types';

function rich(n:RichNode,key=0):ReactNode {
  if(n.type==='text'){
    let child:ReactNode=n.text;
    for(const mark of n.marks??[]){if(mark.type==='bold')child=<strong>{child}</strong>;if(mark.type==='italic')child=<em>{child}</em>;if(mark.type==='strike')child=<s>{child}</s>;if(mark.type==='underline')child=<u>{child}</u>;if(mark.type==='code')child=<code>{child}</code>;if(mark.type==='link'){const href=String(mark.attrs?.['href']??'');if(isRichLinkHref(href))child=<a href={href} className="underline">{child}</a>;}}
    return <span key={key}>{child}</span>;
  }
  const children=n.content?.map((c,i)=>rich(c,i));
  const align=['left','center','right','justify'].includes(String(n.attrs?.['textAlign']))?String(n.attrs?.['textAlign']):undefined;
  const style={textAlign:align} as CSSProperties;
  if(n.type==='heading'){const level=Number(n.attrs?.['level']);return level===3?<h3 key={key} style={style}>{children}</h3>:<h2 key={key} style={style}>{children}</h2>;}
  if(n.type==='paragraph')return <p key={key} style={style}>{children}</p>;
  if(n.type==='bulletList')return <ul key={key}>{children}</ul>;
  if(n.type==='orderedList')return <ol key={key}>{children}</ol>;
  if(n.type==='listItem')return <li key={key}>{children}</li>;
  if(n.type==='blockquote')return <blockquote key={key}>{children}</blockquote>;
  if(n.type==='codeBlock')return <pre key={key} className="max-w-full overflow-x-auto"><code>{children}</code></pre>;
  if(n.type==='hardBreak')return <br key={key}/>;
  if(n.type==='horizontalRule')return <hr key={key}/>;
  return <div key={key}>{children}</div>;
}
export function pageAppearance(s:StorePage['style']):CSSProperties {
  return {'--page-font':findFontFamily(findFontOption(s.font).family)?.stack??'var(--store-font-body, var(--font-sn-body))','--page-size':`${s.size}px`,'--page-weight':s.weight,'--page-align':s.align,'--page-color':s.color??'var(--foreground)','--page-bg':s.bg??'transparent','--page-border':s.border??'var(--border)','--page-padding':`${s.padding}px`,'--page-margin':`${s.margin}px`,'--page-radius':`${s.radius}px`,'--page-border-width':`${s.border_width}px`} as CSSProperties;
}
export function StorePageContent({page,store,preview=false,hideTitle=false}:{page:StorePage;store:StoreSettings;preview?:boolean;hideTitle?:boolean}) {
  const fontIds=[...new Set([page.style.font,...page.blocks.map(b=>b.style.font)])];
  return <article className="store-page-content min-h-[55vh]" style={pageAppearance(page.style)}>
    {fontIds.map(font=>{const href=typographyFontsHref({body:{font}});return href?<link key={font} rel="stylesheet" href={href}/>:null;})}
    {!hideTitle&&<h1 className="mb-8 text-3xl font-semibold" data-font-role="heading">{page.title}</h1>}
    {page.blocks.map(block=><section key={block.id} className="store-page-block" style={pageAppearance(block.style)}>
      {block.type==='text'&&(block.rich?rich(block.rich):<p className="whitespace-pre-wrap">{block.text}</p>)}
      {block.type==='image'&&block.url&&<img src={block.url} alt={block.alt} loading="lazy" className="h-auto max-w-full"/>}
      {block.type==='button'&&(()=>{const p=store.pages?.find(p=>p.id===block.page)??[];const href=block.page?(Array.isArray(p)?undefined:pageHref(p,store.slug)):block.url;return href?<Button asChild className="whitespace-normal" data-store-button><a href={href} onClick={preview?e=>e.preventDefault():undefined}>{block.text||'Saiba mais'}</a></Button>:null;})()}
      {block.type==='divider'&&<hr className="border-border"/>}
      {block.type==='space'&&<div aria-hidden className="min-h-8"/>}
    </section>)}
  </article>;
}

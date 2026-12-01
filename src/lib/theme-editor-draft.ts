import type { ThemeSnapshot } from './admin.functions';
import type { HomeSettings, HeaderSettings } from './product-types';
type PublishedBranding = {
 home?: HomeSettings | undefined; header?: object | undefined;
 name?: string | undefined; logo_url?: string | null | undefined; footer_logo_url?: string | null | undefined;
 favicon_url?: string | null | undefined; show_footer?: boolean | undefined;
};
/** Reconcile a server-side identity import once, retaining unrelated local edits and later branding choices. */
export function protectPublishedBranding(published: PublishedBranding, snapshot: ThemeSnapshot): ThemeSnapshot {
 const revision=published.home?.branding_revision;
 if(!revision||revision===snapshot.home?.branding_revision)return snapshot;
 const keys=['name','logo_url','footer_logo_url','favicon_url','show_footer'] as const;
 const identity=Object.fromEntries(keys.filter(key=>key in published).map(key=>[key,published[key]]));
 const home={...published.home,...snapshot.home,branding_revision:revision};
 if(published.home?.palette_version)home.palette_version=published.home.palette_version;
 if(published.home?.footer)home.footer=published.home.footer;else delete home.footer;
 if(published.home?.collection_list)home.collection_list={...published.home.collection_list,...snapshot.home?.collection_list,icon_background:published.home.collection_list.icon_background,icon_color:published.home.collection_list.icon_color,finish:published.home.collection_list.finish};
 if(published.home?.sections&&snapshot.home?.sections)home.sections=snapshot.home.sections.map(section=>{
  const live=published.home!.sections!.find(item=>item.id===section.id&&item.type===section.type);
  if(!live)return section;
  if(section.type==='featured-collection'&&live.card_style){
   const keys=['title_color','price_color','button_color','button_text','button_style'] as const;
   const colors=Object.fromEntries(keys.filter(key=>key in live.card_style!).map(key=>[key,live.card_style![key]]));
   return {...section,card_style:{...section.card_style,...colors}};
  }
  if(section.type==='icon-benefits'&&live.icon_color)return {...section,icon_color:live.icon_color,...(live.icon_background?{icon_background:live.icon_background}:{}),...(section.benefit_items?{benefit_items:section.benefit_items.map(item=>{
   const current=live.benefit_items?.find(value=>value.id===item.id);
   return current?.icon_color?{...item,icon_color:current.icon_color}:item;
  })}:{})};
  if(section.type==='info-badges'&&live.icon_color)return {...section,icon_color:live.icon_color,...(live.icon_background?{icon_background:live.icon_background}:{}),...(section.badges?{badges:section.badges.map(item=>{
   const current=live.badges?.find(value=>value.id===item.id);
   return current?.icon_color?{...item,icon_color:current.icon_color}:item;
  })}:{})};
  return section;
 });
 if(published.home?.new_checkout&&snapshot.home?.new_checkout){
  const live=published.home.new_checkout;
  home.new_checkout={...snapshot.home.new_checkout,...(live.style?{style:live.style}:{}),...(live.header?{header:live.header}:{}),...(live.footer?{footer:live.footer}:{})};
 }
 return {...snapshot,...identity,...(published.header?{header:published.header as HeaderSettings}:{}),home};
}
export type EditorDraft = { version: 1; snapshot: ThemeSnapshot; pageId: string; productSlug: string; savedAt: string };
export function editorDraftKey(storeId: string, userId: string) { return `theme-editor:draft:v1:${userId}:${storeId}`; }
export function mergeVisualSnapshot<T extends PublishedBranding & { checkout?: object }>(published: T, snapshot: ThemeSnapshot): T {
 snapshot=protectPublishedBranding(published,snapshot);
 return { ...published, ...snapshot, checkout: { ...published.checkout, ...snapshot.checkout }, header: { ...published.header, ...snapshot.header }, ...(snapshot.home ? { home: snapshot.home } : {}) };
}
export function restoreEditorDraft(raw: string | null): EditorDraft | null {
 if (!raw) return null;
 try { const value = JSON.parse(raw); return value.version === 1 && value.snapshot && typeof value.snapshot === 'object' && typeof value.pageId === 'string' ? value : null; } catch { return null; }
}

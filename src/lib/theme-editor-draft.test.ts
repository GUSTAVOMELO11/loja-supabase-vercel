import {describe,it,expect} from 'vitest';
import {editorDraftKey,mergeVisualSnapshot,protectPublishedBranding,restoreEditorDraft} from './theme-editor-draft';
import {createDefaultFooter} from './store-footer';
import {EDITOR_PAGES,findEditorPage} from './theme-editor-registry';
import {CHECKOUT_PATH} from './checkout-route';
import {createHomeSection} from './home-sections';
describe('Editor isolation rules',()=>{
 it('no longer offers the three old checkout models in the editor',()=>{expect(EDITOR_PAGES.some(p=>/^checkout-/.test(p.id))).toBe(false);expect(findEditorPage('checkout-v2').id).toBe('home');expect(EDITOR_PAGES.filter(p=>p.category==='Compra').map(p=>p.id)).toEqual(['cart','new-checkout','pix','confirmed']);});
 it('every buy button sends customers to checkout V1',()=>{expect(CHECKOUT_PATH).toBe('/checkout-v1');expect(findEditorPage('new-checkout').path).toBe('/checkout-v1');});
 it('restoring visual settings never replaces payment or active checkout rules',()=>{const published={name:'Loja',checkout:{checkout_model:'v2',primary_color:'old',payment_methods:{pix:true},shipping:20}};const restored=mergeVisualSnapshot(published,{name:'Rascunho',checkout:{primary_color:'new'}});expect(restored.checkout.checkout_model).toBe('v2');expect(restored.checkout.payment_methods).toEqual({pix:true});expect(restored.checkout.shipping).toBe(20);expect(published.name).toBe('Loja');});
 it('persists a reloadable draft separately for each user and store',()=>{const raw=JSON.stringify({version:1,snapshot:{name:'Meu rascunho'},pageId:'product',productSlug:'praxis',savedAt:'2026-11-09T16:52:00Z'});expect(restoreEditorDraft(raw)?.snapshot.name).toBe('Meu rascunho');expect(editorDraftKey('loja','a')).not.toBe(editorDraftKey('loja','b'));expect(restoreEditorDraft('invalid')).toBeNull();});
 it('no longer offers the old store vitrine page',()=>{expect(EDITOR_PAGES.some(p=>p.id==='store'||p.label==='Vitrine da loja')).toBe(false);expect(findEditorPage('store').id).toBe('home');expect(findEditorPage('home').path).toBe('/');});
});

describe('favicon draft compatibility',()=>{
 const published={name:'Loja',favicon_url:'/original.ico',logo_url:'/logo.png',checkout:{primary_color:'brown',payment_methods:{pix:true}}};
 it('retains the saved icon for older snapshots without a favicon',()=>{
  expect(mergeVisualSnapshot(published,{name:'Novo nome'}).favicon_url).toBe('/original.ico');
 });
 it('restores a selected icon and preserves an explicit removal without touching other settings',()=>{
  const raw=JSON.stringify({version:1,snapshot:{favicon_url:'/new.png'},pageId:'home',productSlug:'product',savedAt:'2026-11-25'});
  const restored=mergeVisualSnapshot(published,restoreEditorDraft(raw)!.snapshot);expect(restored.favicon_url).toBe('/new.png');expect(restored.logo_url).toBe('/logo.png');expect(restored.checkout.payment_methods).toEqual({pix:true});expect(mergeVisualSnapshot(published,{favicon_url:null}).favicon_url).toBeNull();expect(published.favicon_url).toBe('/original.ico');
 });
});

describe('imported branding and old browser drafts',()=>{
 const footer=createDefaultFooter({logo_url:'/branding/vivelar/footer-logo.webp'});
 const published={name:'Vivellar',logo_url:'/branding/vivelar/header-logo.webp',footer_logo_url:'/branding/vivelar/footer-logo.webp',favicon_url:'/branding/vivelar/favicon.jpg',show_footer:true,header:{model:'premium' as const},home:{branding_revision:'imported-v1',footer,marquee_items:['Published']},checkout:{primary_color:'#9b2c2c',payment_methods:{pix:false}}};
 it('retains the imported header, identity and single footer while restoring unrelated local edits',()=>{
  const snapshot={name:'Florena',logo_url:'/previous.png',show_footer:false,header:{show_menu:false},home:{marquee_items:['My unpublished text']}};
  const next=mergeVisualSnapshot(published,snapshot);
  expect(next).toMatchObject({name:'Vivellar',logo_url:published.logo_url,footer_logo_url:published.footer_logo_url,favicon_url:published.favicon_url,show_footer:true,header:published.header,home:{branding_revision:'imported-v1',footer,marquee_items:['My unpublished text']}});
  expect(next.checkout).toEqual(published.checkout);
  expect(snapshot.name).toBe('Florena');
 });
 it('allows subsequent branding edits after the new revision has reached the draft',()=>{
  const snapshot={name:'Meu novo nome',logo_url:null,header:{show_menu:false},home:{branding_revision:'imported-v1',footer:{...footer,logo:{...footer.logo,url:'/my-logo.webp'}}}};
  expect(protectPublishedBranding(published,snapshot)).toBe(snapshot);
  expect(mergeVisualSnapshot(published,snapshot)).toMatchObject(snapshot);
 });
 it('keeps the published home content when an older client sends only a name',()=>{
  const next=protectPublishedBranding(published,{name:'Florena'});
  expect(next.home).toEqual(published.home);
  expect(next.name).toBe('Vivellar');
 });
 it('restores the current palette and category colors without losing unrelated category edits',()=>{
  const current={...published,home:{...published.home,palette_version:'florita-wine-cream-v1' as const,collection_list:{model:'clean' as const,icon_background:'#e60024',icon_color:'#ffffff',finish:'luminous' as const,spacing:100}}};
  const snapshot={home:{palette_version:'florita-rose-v1' as const,collection_list:{icon_background:'#fef3c7',finish:'standard' as const,spacing:125,title:'Meu título'}}};
  const next=mergeVisualSnapshot(current,snapshot);
  expect(next.home).toMatchObject({palette_version:current.home.palette_version,collection_list:{icon_background:'#e60024',icon_color:'#ffffff',finish:'luminous',spacing:125,title:'Meu título'}});
  expect(next.checkout).toEqual(published.checkout);
  const later={home:{...next.home,collection_list:{...next.home.collection_list,icon_background:'#123456',icon_color:'#eeeeee',finish:'standard' as const}}};
  expect(protectPublishedBranding(current,later)).toBe(later);
 });
 it('retains imported home card/icon colors while preserving content, layout and later manual choices',()=>{
  const card={...createHomeSection('featured-collection'),id:'cards',card_style:{title_color:'#111111',price_color:'#111111',button_color:'#15803d',button_text:'#ffffff',button_style:'solid' as const}};
  const benefits={...createHomeSection('icon-benefits'),id:'benefits',icon_color:'#430011',icon_background:'#f7f1f3',benefit_items:[{id:'help',icon:'truck',title:'Entrega',description:'Acompanhe',enabled:true,icon_color:'#430011'}]};
  const current={...published,home:{...published.home,branding_revision:'home-paint-v2',sections:[card,benefits]}};
  const snapshot={home:{branding_revision:'imported-v1',sections:[{...benefits,title:'Meu título',benefit_items:[{...benefits.benefit_items[0]!,description:'Minha descrição',icon_color:'#9b2c2c'}]},{...card,enabled:false,card_style:{button_color:'#9b2c2c',button_radius:18}}]}};
  const next=mergeVisualSnapshot(current,snapshot);
  expect(next.home.sections[0]).toMatchObject({title:'Meu título',icon_color:'#430011',icon_background:'#f7f1f3',benefit_items:[{description:'Minha descrição',icon_color:'#430011'}]});
  expect(next.home.sections[1]).toMatchObject({enabled:false,card_style:{...card.card_style,button_radius:18}});
  expect(next.checkout).toEqual(published.checkout);
  const later={home:{...next.home,sections:[{...card,card_style:{button_color:'#123456'}}]}};
  expect(protectPublishedBranding(current,later)).toBe(later);
 });
 it('restores imported checkout presentation without replacing local payment preferences',()=>{
  const current={...published,home:{...published.home,new_checkout:{style:{shared:{max_width_desktop:1266,accent:'#430011'}},header:{bg:'#430011'},footer:{email:'suporte@vivellar.com'}}}};
  const snapshot={home:{new_checkout:{style:{shared:{max_width_desktop:900}},payment:{initial_method:'card' as const,show_pix_badge:false}}}};
  const next=mergeVisualSnapshot(current,snapshot);
  expect(next.home.new_checkout).toMatchObject({...current.home.new_checkout,payment:snapshot.home.new_checkout.payment});
  expect(next.checkout).toEqual(published.checkout);
 });
});

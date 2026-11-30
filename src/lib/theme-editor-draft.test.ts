import {describe,it,expect} from 'vitest';
import {editorDraftKey,mergeVisualSnapshot,restoreEditorDraft} from './theme-editor-draft';
import {EDITOR_PAGES,findEditorPage} from './theme-editor-registry';
import {CHECKOUT_PATH} from './checkout-route';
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

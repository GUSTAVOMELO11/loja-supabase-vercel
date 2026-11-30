import { describe, expect, it } from 'vitest';
import { createHomeSection, homeSectionSchema } from './home-sections';
import { collectionListSchema, resolveCollectionList } from './collection-list';
import { prepareHomeLuminousFinish, VIVELLAR_BENEFITS_SECTION } from './home-luminous-finish';
import { applyStorePalette } from './store-palette';
import { mergeVisualSnapshot } from './theme-editor-draft';
import type { StoreSettings } from './product-types';

function store() {
  const section = createHomeSection('icon-benefits', VIVELLAR_BENEFITS_SECTION);
  section.section_bg = '#fdfbf7'; section.icon_color = '#b35309';
  return { id:'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', header:{}, checkout:{payment_methods:{pix:{enabled:true}}}, home:{
    palette_version:'vivellar-solar-dusk-v1', sections:[section], collection_list:{model:'clean',preset_version:1,title:'Minhas categorias',background:'#ffffff',icon_background:'#f3e9da',layout:'carousel',size:85,spacing:50},
    collections:[{id:'a',title:'Móveis',icon:'armchair',enabled:true,product_ids:['p'],link_collection_id:'b'}],
    shipping:{name:'Entrega',price_cents:900,min_days:5,max_days:8},discounts:{pix_global:{enabled:true,percent:5}},
  }} as unknown as StoreSettings;
}
describe('approved Vivellar home finish',()=>{
  it('changes only the owned stock copy and finish, retaining colors, items, catalog and operations',()=>{
    const before=store(), original=structuredClone(before), next=prepareHomeLuminousFinish(before), section=next.home!.sections![0]!;
    expect(before).toEqual(original);
    expect(section.title).toBe('Por que escolher a Vivellar?');
    expect(JSON.stringify(section.benefit_items)).not.toMatch(/Praxis|direto da fábrica|produção|assistência técnica nacional/);
    expect(section.benefits_style).toMatchObject({finish:'luminous',vivellar_version:1});
    expect(section.section_bg).toBe(original.home!.sections![0]!.section_bg);
    expect(section.icon_color).toBe(original.home!.sections![0]!.icon_color);
    expect(section.benefit_items?.map(i=>({id:i.id,enabled:i.enabled}))).toEqual(original.home!.sections![0]!.benefit_items?.map(i=>({id:i.id,enabled:i.enabled})));
    expect(next.home!.collection_list).toMatchObject({...original.home!.collection_list,finish:'luminous',finish_version:1});
    expect(next.home!.collections).toEqual(original.home!.collections);
    expect(next.checkout).toEqual(original.checkout);expect(next.header).toEqual(original.header);
    expect(next.home!.shipping).toEqual(original.home!.shipping);expect(next.home!.discounts).toEqual(original.home!.discounts);
    expect(prepareHomeLuminousFinish(next)).toBe(next);
  });
  it('repairs old local drafts through the real restore pipeline without undoing merchant customizations',()=>{
    const original=store(), published=applyStorePalette(original), old=structuredClone(original.home!);
    old.sections![0]!.benefit_items!.reverse();
    const item=old.sections![0]!.benefit_items![1]!;item.description='Minha descrição personalizada';item.icon_color='#123456';item.enabled=false;
    old.sections![0]!.benefit_items!.splice(2,1);
    const restored=applyStorePalette(mergeVisualSnapshot(published,{home:old}));
    expect(restored.home!.sections![0]!.title).toBe('Por que escolher a Vivellar?');
    expect(restored.home!.sections![0]!.benefit_items?.map(i=>i.id)).toEqual(old.sections![0]!.benefit_items!.map(i=>i.id));
    expect(restored.home!.sections![0]!.benefit_items?.find(i=>i.id===item.id)).toMatchObject({description:item.description,icon_color:'#123456',enabled:false});
    expect(restored.home!.collection_list).toMatchObject({finish:'luminous',finish_version:1});
  });
  it('keeps later text edits and explicit finish-off choices through validation and reload',()=>{
    const next=prepareHomeLuminousFinish(store());const section=next.home!.sections![0]!;
    section.title='Por que comprar com a gente?';section.benefit_items![0]!.title='Meu benefício';
    section.benefits_style!.finish='standard';next.home!.collection_list!.finish='standard';
    next.home!.sections![0]=homeSectionSchema.parse(section);
    next.home!.collection_list=collectionListSchema.parse({...resolveCollectionList(next.home!.collection_list),icon_background:'#abcdef'});
    const restored=applyStorePalette(JSON.parse(JSON.stringify(next)) as StoreSettings);
    expect(restored.home!.sections![0]!.title).toBe(section.title);
    expect(restored.home!.sections![0]!.benefit_items![0]!.title).toBe('Meu benefício');
    expect(restored.home!.sections![0]!.benefits_style!.finish).toBe('standard');
    expect(restored.home!.collection_list).toMatchObject({finish:'standard',finish_version:1,icon_background:'#abcdef'});
  });
  it('does not recreate deleted blocks or modify another store',()=>{
    const other={...store(),id:'other-store'};expect(prepareHomeLuminousFinish(other)).toBe(other);
    const empty={...store(),home:{}};expect(prepareHomeLuminousFinish(empty)).toBe(empty);
    const missing={...store(),home:{sections:[createHomeSection('icon-benefits','another-section')]}};
    expect(prepareHomeLuminousFinish(missing)).toBe(missing);
  });
});

import { describe,it,expect } from 'vitest';
import { createHomeSection,homeSectionSchema,removeHomeSection } from './home-sections';
import { createIconBenefits,visibleIconBenefits } from './icon-benefits';
describe('Benefícios com ícones',()=>{
  it('inicia seis benefícios editáveis com identificadores independentes',()=>{
    const a=createHomeSection('icon-benefits'),b=createHomeSection('icon-benefits');
    expect(a.benefit_items).toHaveLength(6);expect(new Set(a.benefit_items?.map(i=>i.id)).size).toBe(6);
    expect(a.benefit_items?.[0]?.id).not.toBe(b.benefit_items?.[0]?.id);
    expect(a.mobile.columns).toBe(1);expect(a.desktop.columns).toBe(1);
  });
  it('oculta somente o item escolhido preservando seus ajustes',()=>{
    const items=createIconBenefits();const first=items[0];if(!first)throw Error('Item ausente');first.enabled=false;first.icon_color='#8815b2';
    expect(visibleIconBenefits(items)).toHaveLength(5);expect(items[0]?.icon_color).toBe('#8815b2');
  });
  it('preserva estilos individuais e ordem após salvar o rascunho',()=>{
    const section=createHomeSection('icon-benefits');section.benefit_items?.reverse();const first=section.benefit_items?.[0];if(!first)throw Error('Item ausente');
    first.icon_size=40;first.title_size=24;first.description_size=18;first.gap=12;
    const saved=homeSectionSchema.parse(JSON.parse(JSON.stringify(section)));
    expect(saved.benefit_items?.[0]).toMatchObject({id:first.id,icon_size:40,title_size:24,description_size:18,gap:12});
  });
  it('aceita mais de 24 itens sem limite arbitrário e exclui apenas apresentação',()=>{
    const section=createHomeSection('icon-benefits','benefits');section.benefit_items=Array.from({length:60},()=>createIconBenefits()[0]).flatMap(i=>i?[i]:[]);
    expect(homeSectionSchema.parse(section).benefit_items).toHaveLength(60);
    const badges=createHomeSection('info-badges','badges');const home={sections:[section,badges],collections:[{id:'c',title:'Cozinha',enabled:true,product_ids:['p']}]};
    const after={...home,...removeHomeSection(home,'benefits')};expect(after.sections).toEqual([badges]);expect(after.collections[0]?.product_ids).toEqual(['p']);
  });
});
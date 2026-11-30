import { describe, expect, it } from 'vitest';
import { optionPresentation, productVariantsLookSchema, variantDevice, variantFont, variantModel, withVariantIndicatorColor, withSelectedVariantBorderWidth, withLinkedVariantStyle } from './product-variants-look';
import { productPurchaseSchema, purchaseModelActive, resolveVision } from './product-purchase';
import { optionSelectable, variantPricing, type Product } from './product-types';
const option = { value: 'branco', label: 'Branco', image: '/branco.jpg' };
const group = { name: 'cor', label: 'Cor', use_image: true, options: [{ value: 'branco', label: 'Branco', image: '/branco.jpg' }] };
describe('Variantes visuais sem alterar catálogo', () => {
 it('Inter no título acompanha Cor e Voltagem sem copiar modelos',()=>{
  const c={groups:{cor:{model:'image' as const},voltagem:{model:'name' as const}}};
  const next=withLinkedVariantStyle(c,[group,{...group,name:'voltagem'}],'cor',{title_font:'inter'});
  expect(next.groups?.['cor']).toEqual({model:'image',title_font:'inter'});
  expect(next.groups?.['voltagem']).toEqual({model:'name',title_font:'inter'});
 });
 it('Inter nas opções acompanha os grupos sem alterar fonte do título',()=>{
  const next=withLinkedVariantStyle({groups:{voltagem:{title_font:'poppins'}}},[group,{...group,name:'voltagem'}],'cor',{font:'inter'});
  expect(next.groups?.['cor']?.font).toBe('inter');expect(next.groups?.['voltagem']?.font).toBe('inter');expect(next.groups?.['voltagem']?.title_font).toBe('poppins');
 });
 it('cor de texto selecionado acompanha todos os grupos',()=>{
  const next=withLinkedVariantStyle(undefined,[group,{...group,name:'voltagem'}],'cor',{selected_text:'#A39075'});
  expect(next.groups?.['cor']?.selected_text).toBe('#A39075');expect(next.groups?.['voltagem']?.selected_text).toBe('#A39075');
 });
 it('cor de indicador acompanha inclusive grupo desativado para futura ativação',()=>{
  const next=withLinkedVariantStyle({groups:{voltagem:{indicator:{enabled:false,size:20}}}},[group,{...group,name:'voltagem'}],'cor',{indicator:{bg:'#A39075',color:'#FFFFFF'}});
  expect(next.groups?.['voltagem']?.indicator).toEqual({enabled:false,size:20,bg:'#A39075',color:'#FFFFFF'});
 });
 it('tamanho do texto acompanha por dispositivo sem copiar largura ou apagar desktop',()=>{
  const next=withLinkedVariantStyle({groups:{cor:{mobile:{width:90}},voltagem:{mobile:{width:65},desktop:{font_size:22}}}},[group,{...group,name:'voltagem'}],'cor',{mobile:{font_size:18,title_size:16}});
  expect(next.groups?.['cor']?.mobile).toEqual({width:90,font_size:18,title_size:16});expect(next.groups?.['voltagem']?.mobile).toEqual({width:65,font_size:18,title_size:16});expect(next.groups?.['voltagem']?.desktop?.font_size).toBe(22);
  expect(productVariantsLookSchema.parse(JSON.parse(JSON.stringify(next)))).toEqual(next);
 });
 it('desligar vínculo permite ajuste individual explícito',()=>{
  const next=withLinkedVariantStyle({linked_styles:false,groups:{voltagem:{font:'poppins'}}},[group,{...group,name:'voltagem'}],'cor',{font:'inter'});
  expect(next.groups?.['cor']?.font).toBe('inter');expect(next.groups?.['voltagem']?.font).toBe('poppins');
 });
 it('amarelo no indicador de cor também atualiza voltagem ativa preservando tamanho e estado desativado',()=>{
  const groups=[group,{...group,name:'voltagem'},{...group,name:'tamanho'}];
  const config=productVariantsLookSchema.parse({groups:{cor:{indicator:{enabled:true,size:18}},voltagem:{indicator:{enabled:true,size:16}},tamanho:{indicator:{enabled:false,bg:'#ffffff'}}}});
  const next=withVariantIndicatorColor(config,groups,'cor','bg','#FF9F1C');
  expect(next.groups?.['cor']?.indicator).toEqual({enabled:true,size:18,bg:'#FF9F1C'});
  expect(next.groups?.['voltagem']?.indicator).toEqual({enabled:true,size:16,bg:'#FF9F1C'});
  expect(next.groups?.['tamanho']).toEqual(config.groups?.['tamanho']);
  expect(config.groups?.['voltagem']?.indicator?.bg).toBeUndefined();
  expect(productVariantsLookSchema.parse(JSON.parse(JSON.stringify(next)))).toEqual(next);
 });
 it('cor do check também interliga e desligar vínculo mantém cores individuais',()=>{
  const groups=[group,{...group,name:'voltagem'}];
  const config=productVariantsLookSchema.parse({groups:{cor:{check:true},voltagem:{indicator:{enabled:true,color:'#ffffff'}}}});
  expect(withVariantIndicatorColor(config,groups,'cor','color','#000000').groups?.['voltagem']?.indicator?.color).toBe('#000000');
  const next=withVariantIndicatorColor({...config,linked_indicator_colors:false},groups,'cor','bg','#FF9F1C');
  expect(next.groups?.['cor']?.indicator?.bg).toBe('#FF9F1C');
  expect(next.groups?.['voltagem']).toEqual(config.groups?.['voltagem']);
 });
 it('salva indicador por atributo e preserva configurações ao reabrir', () => {
  const c = {groups:{cor:{indicator:{enabled:true,size:16,stroke:2.5,x:0,y:0,position:'top_right'},selected_bg_mode:'custom',selected_bg_opacity:15},voltagem:{indicator:{enabled:false}},tamanho:{indicator:{enabled:true}}},linked_selected_border:false};
  const saved = productVariantsLookSchema.parse(JSON.parse(JSON.stringify(c)));
  expect(saved).toEqual(c);
  expect(productPurchaseSchema.parse({variants:saved}).variants).toEqual(c);
 });
 it('o ajuste de borda selecionada interliga imagem, voltagem e tamanho sem substituir os modelos', () => {
  const groups = [group, {...group,name:'voltagem',label:'Voltagem',use_image:false}, {...group,name:'tamanho',label:'Tamanho',use_image:false}];
  const config = productVariantsLookSchema.parse({groups:{cor:{model:'image',selected_border_width:1,mobile:{width:90}},voltagem:{model:'name',selected_border_width:2},tamanho:{model:'name',selected_border_width:3}},desktop:{gap:16}});
  const next = productVariantsLookSchema.parse(withSelectedVariantBorderWidth(config,groups,4));
  for (const g of groups) expect(next.groups?.[g.name]?.selected_border_width).toBe(4);
  expect(next.groups?.['cor']?.model).toBe('image');
  expect(next.groups?.['voltagem']?.model).toBe('name');
  expect(next.groups?.['cor']?.mobile?.width).toBe(90);
  expect(config.groups?.['voltagem']?.selected_border_width).toBe(2);
  const reset = productVariantsLookSchema.parse(withSelectedVariantBorderWidth(next,groups,0));
  for (const g of groups) expect(reset.groups?.[g.name]?.selected_border_width).toBe(0);
 });
 it('somente imagem oculta texto quando existe imagem', () => expect(optionPresentation(group, option, {model:'image'})).toEqual({image:true,text:false}));
 it('somente nome nunca renderiza imagem', () => expect(optionPresentation(group, option, {model:'name'})).toEqual({image:false,text:true}));
 it('imagem e nome exibe os dois', () => expect(optionPresentation(group, option, {model:'image_name'})).toEqual({image:true,text:true}));
 it('sem imagem ou falha mostra nome', () => {expect(optionPresentation(group,{value:'preto',label:'Preto'},{model:'image'})).toEqual({image:false,text:true});expect(optionPresentation(group,option,{model:'image'},true).text).toBe(true);});
 it('grupos independentes mantêm modelos diferentes e valores reais', () => {const c=productVariantsLookSchema.parse({groups:{cor:{model:'image_name'},voltagem:{model:'name'}}});expect(variantModel(group,c.groups?.['cor'])).toBe('image_name');expect(variantModel({...group,name:'voltagem'},c.groups?.['voltagem'])).toBe('name');expect(group.options[0]?.value).toBe('branco');});
 it('dispositivos herdam celular e permitem substituição desktop', () => {expect(variantDevice({mobile:{gap:8},desktop:{gap:16}},{mobile:{width:90},desktop:{width:150}},true)).toEqual({gap:16,width:150});expect(variantDevice(undefined,{mobile:{width:90},desktop:{width:150}},false).width).toBe(90);});
 it('fonte herdada permanece dinâmica e manual é preservada', () => {expect(variantFont('inherit')).toContain('--store-font-body');expect(variantFont('inherit',true)).toContain('--store-font-heading');expect(variantFont('inter')).toContain('"Inter"');});
 it('salvamento mantém configuração antiga e campos opcionais sem migração', () => {const old={model:'vision' as const,vision:{variant_height:60,variant_bg:'#ffffff'}};expect(productPurchaseSchema.parse(old)).toEqual(old);const next=productPurchaseSchema.parse({...old,variants:{groups:{cor:{model:'image',mobile:{width:100},selected_border_width:3}}}});expect(next.vision).toEqual(old.vision);expect(next.variants?.groups?.['cor']?.mobile?.width).toBe(100);expect(resolveVision(next).variant_height).toBe(60);});
 it('ajuste de variantes não ativa modelo de compra desativado',()=>expect(purchaseModelActive({enabled:false,variants:{show:true}})).toBe(false));
 it('preço SKU estoque e disponibilidade usam as regras reais',()=>{const p={price:100,previous_price:120,stock:10,variants:[group],variant_combos:[{key:'branco',price:150,stock:2,sku:'B1',active:true}]} as Product;expect(variantPricing(p,{cor:'branco'})).toMatchObject({price:150,stock:2});expect(optionSelectable(p,{},'cor','branco')).toBe(true);expect(optionSelectable({...p,variant_combos:[{key:'branco',price:150,sku:'B1',active:true,stock:0}]},{},'cor','branco')).toBe(false);});
});
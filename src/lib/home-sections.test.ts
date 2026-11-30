import { resolveHomeSectionTypography } from './home-sections';
import { describe, expect, it } from 'vitest';
import { DEFAULT_COLLECTION_INDICATORS, featuredProducts, assertSectionCollections, collectionCardMetrics, collectionCardName, collectionPath, createHomeSection, homeSectionSchema, homeSectionVisible, removeHomeSection, orderedHomeIds, reorderIds, sectionProducts, visibleCollectionCards } from './home-sections';
const collections = [{id:'kitchen', title:'Cozinha', enabled:true, product_ids:['b','a']}];
describe('Seções de coleções reais', () => {
  it('preserva tamanhos locais de título e subtítulo na configuração salva sem alterar layouts', () => {
    const section = createHomeSection('featured-collection');
    section.title_size = 40; section.subtitle_size = 18;
    const restored = homeSectionSchema.parse(JSON.parse(JSON.stringify(section)));
    expect(restored.title_size).toBe(40);
    expect(restored.subtitle_size).toBe(18);
    expect(restored.mobile).toEqual(section.mobile);
    expect(restored.desktop).toEqual(section.desktop);
  });
  it('preserva indicadores legados sem adicionar barras automaticamente', () => {
    const section=createHomeSection('featured-collection'); section.mobile.dots=true;
    expect(homeSectionSchema.parse(section).mobile.indicators).toBeUndefined();
    expect(homeSectionSchema.parse(section).mobile.dots).toBe(true);
  });
  it('salva as configurações de barras individualmente sem modificar outra coleção ou dispositivo', () => {
    const first=createHomeSection('featured-collection','lavanderia'), second=createHomeSection('featured-collection','cozinha');
    first.mobile={...first.mobile,mode:'carousel',dots:true,indicators:{...DEFAULT_COLLECTION_INDICATORS,active_color:'#8815b2',inactive_color:'#c8ccd0'}};
    const restored=homeSectionSchema.parse(JSON.parse(JSON.stringify(first)));
    expect(restored.mobile.indicators).toEqual({style:'bars',height:3,width:126,gap:4,distance:32,radius:0,active_color:'#8815b2',inactive_color:'#c8ccd0'});
    expect(second.mobile.dots).toBe(false); expect(second.mobile.indicators).toBeUndefined(); expect(first.desktop.indicators).toBeUndefined();
  });
  it('preserva ajustes de indicadores ao salvar em grade e voltar ao carrossel', () => {
    const section=createHomeSection('featured-collection'); section.mobile.indicators={...DEFAULT_COLLECTION_INDICATORS,width:80};
    section.mobile.mode='grid'; const restored=homeSectionSchema.parse(section); restored.mobile.mode='carousel';
    expect(restored.mobile.indicators?.width).toBe(80);
  });
  it('personaliza o nome sem alterar a coleção real', () => {
    const collection=collections[0]; if(!collection) throw new Error('Coleção ausente');
    expect(collectionCardName({id:'a',collection_id:'kitchen',enabled:true,source:'icon',name:'Minha cozinha'},collection)).toBe('Minha cozinha');
    expect(collection.title).toBe('Cozinha');
    expect(collectionCardName({id:'a',collection_id:'kitchen',enabled:true,source:'icon',name:''},collection)).toBe('Cozinha');
  });
  it('mantém duas colunas no celular e quatro no desktop', () => {
    const section=createHomeSection('collection-list');
    expect(section.mobile.columns).toBe(2); expect(section.desktop.columns).toBe(4);
  });
  it('ajusta o quadrado sem mexer no ícone, e o ícone sem mexer no quadrado', () => {
    expect(collectionCardMetrics()).toEqual({paddingY:24,paddingX:12,minHeight:132,gap:12,iconCircle:64,iconGlyph:28,fontSize:14});
    const quadradoPequeno=collectionCardMetrics(100,60);
    expect(quadradoPequeno).toMatchObject({paddingY:14,paddingX:7,minHeight:79,iconCircle:64,iconGlyph:28});
    const iconePequeno=collectionCardMetrics(60,100);
    expect(iconePequeno).toMatchObject({paddingY:24,minHeight:132,iconCircle:38,iconGlyph:17});
  });
  it('oculta seções sem perder configurações e permite reativar', () => {
    const section=createHomeSection('collection-list','list'); section.title='Nossas coleções';
    const home={sections:[section],section_visibility:{'home-banner':false}};
    expect(homeSectionVisible(home,'home-banner')).toBe(false);
    expect(homeSectionVisible({...home,section_visibility:{'home-banner':true}},'home-banner')).toBe(true);
    expect(home.sections[0]?.title).toBe('Nossas coleções');
  });
  it('exclui só a seção visual preservando coleções e produtos', () => {
    const home={sections:[createHomeSection('collection-list','list')],collections};
    const next={...home,...removeHomeSection(home,'list')};
    expect(next.sections).toEqual([]); expect(next.collections).toEqual(collections);
    expect(next.collections[0]?.product_ids).toEqual(['b','a']);
    expect(orderedHomeIds({...home,...removeHomeSection(home,'home-banner')})).not.toContain('home-banner');
  });
  it('protege cabeçalho e rodapé contra ocultação e exclusão', () => {
    for(const id of ['header','footer']){
      expect(removeHomeSection({},id)).toEqual({});
      expect(homeSectionVisible({deleted_sections:[id],section_visibility:{[id]:false}},id)).toBe(true);
    }
  });
  it('mantém a ordem escolhida inclusive antes do banner', () => {
    expect(orderedHomeIds({sections:[createHomeSection('collection-list','list')], section_order:['list','home-banner']})).toEqual(['list','home-banner','home-marquee','home-collection','home-benefits']);
  });
  it('move cards sem duplicar cadastros', () => {expect(reorderIds(['a','b','c'],'c','a')).toEqual(['c','a','b']);});
  it('mantém configurações independentes por seção e dispositivo', () => {
    const first=createHomeSection('featured-collection','a'), second=createHomeSection('featured-collection','b');
    first.mobile.columns=1; expect(first.desktop.columns).toBe(4); expect(second.mobile.columns).toBe(2);
  });
  it('seleciona produtos reais na ordem da coleção e limita somente a apresentação', () => {
    const section=createHomeSection('featured-collection'); section.collection_id='kitchen'; section.mobile.columns=1; section.mobile.rows=1;
    const products=[{id:'a',price:19},{id:'b',price:25},{id:'other',price:1}];
    expect(sectionProducts(section,collections,products,'mobile')).toEqual([{id:'b',price:25}]);
    expect(products[0]?.price).toBe(19);
  });
  it('não publica cards de coleções ocultas ou inexistentes', () => {
    const section=createHomeSection('collection-list'); section.cards=[{id:'1',collection_id:'missing',enabled:true,source:'cover'},{id:'2',collection_id:'kitchen',enabled:false,source:'cover'}];
    expect(visibleCollectionCards(section,collections)).toEqual([]);
  });
  it('não permite referências a coleções de outra loja', () => {
    const section=createHomeSection('featured-collection'); section.collection_id='other-store';
    expect(()=>assertSectionCollections([section],collections)).toThrow('desta loja');
  });
  it('o destino da coleção usa o endereço público da loja', () => {expect(collectionPath('nova-loja', {...collections[0],id:'kitchen',title:'Cozinha',enabled:true,product_ids:[],slug:'cozinha'})).toBe('/colecao/cozinha');});
  it('aceita mais de seis cards sem um limite fixo de apresentação', () => {
    const section=createHomeSection('collection-list'); section.cards=Array.from({length:40},(_,i)=>({id:String(i),collection_id:'kitchen',enabled:true,source:'cover'}));
    expect(visibleCollectionCards(section,collections)).toHaveLength(40);
    expect(homeSectionSchema.parse(section).cards).toHaveLength(40);
  });
  it('não aceita scripts como destino dos cards', () => {
    const section=createHomeSection('collection-list'); section.cards=[{id:'1',collection_id:'kitchen',enabled:true,source:'icon',link:'javascript:alert(1)'}];
    expect(homeSectionSchema.safeParse(section).success).toBe(false);
  });
  it('Produtos Destacado usa produtos reais na ordem escolhida, sem limite fixo', () => {
    const section=createHomeSection('featured-products'); section.product_ids=['b','x','a'];
    expect(featuredProducts(section,[{id:'a'},{id:'b'}]).map(p=>p.id)).toEqual(['b','a']);
    section.product_ids=Array.from({length:9},(_,i)=>String(i));
    expect(featuredProducts(section,Array.from({length:9},(_,i)=>({id:String(i)})))).toHaveLength(9);
  });
  it('Selos informativos nasce com quatro selos editáveis e carrossel no celular', () => {
    const section=createHomeSection('info-badges');
    expect(section.badges).toHaveLength(4);
    expect(section.badges?.map(b=>b.icon)).toEqual(['basket','truck','credit-card','percent']);
    expect(section.mobile.mode).toBe('carousel');
    expect(section.desktop.mode).toBe('grid');
    expect(section.desktop.columns).toBe(4);
    expect(homeSectionSchema.parse(section).badges).toHaveLength(4);
  });
});


describe('tipografia compacta da página inicial', () => {
  it('reduces existing oversized headings and subtitles without changing section content or layout', () => {
    const source = { ...createHomeSection('featured-products'), title: 'Ofertas especiais', title_size: 36, subtitle_size: 19 };
    const result = resolveHomeSectionTypography(source);
    expect(result.title_size).toBe(22);
    expect(result.subtitle_size).toBe(14);
    expect(result.title).toBe(source.title);
    expect(result.mobile).toBe(source.mobile);
    expect(source.title_size).toBe(36);
  });

  it('allows a merchant to explicitly choose a different size later', () => {
    const source = { ...createHomeSection('testimonials'), font_size_mode: 'custom' as const, title_size: 28, subtitle_size: 17 };
    expect(resolveHomeSectionTypography(source)).toBe(source);
    expect(homeSectionSchema.parse(source).font_size_mode).toBe('custom');
  });
});

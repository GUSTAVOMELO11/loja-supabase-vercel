import { NC_EDITOR_SECTIONS } from './new-checkout';
/** Register only shipped pages. The new checkout is a draft-only page until checkout-route switches to it. */
export type EditorSection = { id: string; label: string; panel: 'header' | 'banner' | 'colors' | 'footer' | 'product' | 'product-purchase' | 'product-payment-options' | 'product-variants' | 'product-title' | 'product-gallery' | 'product-info' | 'product-locator' | 'product-reviews' | 'product-rating' | 'cart-drawer' | 'new-checkout' | 'readonly' | 'home-banner' | 'home-marquee' | 'home-collection' | 'home-benefits' | 'tracking'; selector: string; optional?: boolean };
export type EditorPage = { id: string; label: string; category: string; path: string; sections: EditorSection[]; product?: boolean; transactional?: boolean };
const header: EditorSection = { id: 'header', label: 'Cabeçalho', panel: 'header', selector: 'header' };
const footer: EditorSection = { id: 'footer', label: 'Rodapé', panel: 'footer', selector: 'footer', optional: true };
export const productSections: EditorSection[] = [header,
 { id: 'gallery', label: 'Galeria de imagens e vídeos', panel: 'product-gallery', selector: '[data-editor-section="gallery"]' },
 { id: 'title', label: 'Nome do produto', panel: 'product-title', selector: 'h1' },
 { id: 'rating', label: 'Resumo das avaliações', panel: 'product-rating', selector: '[data-editor-section="rating"]' },
 { id: 'variants', label: 'Variantes do produto', panel: 'product-variants', selector: '[data-editor-section="variants"]' },
 { id: 'quantity', label: 'Quantidade', panel: 'readonly', selector: '[data-editor-section="quantity"]' },
 { id: 'price', label: 'Compra e pagamento', panel: 'product-purchase', selector: '[data-editor-section="price"]' },
 { id: 'payment-options', label: 'Opções de pagamento', panel: 'product-payment-options', selector: '[data-editor-section="payment-options"]' },
 { id: 'product-info', label: 'Informações e Garantias', panel: 'product-info', selector: '[data-editor-section="product-info"]', optional: true },
 { id: 'benefits', label: 'Benefícios', panel: 'readonly', selector: '[data-editor-section="benefits"]' },
 { id: 'description', label: 'Descrição e especificações', panel: 'readonly', selector: '[data-editor-section="description"]' },
 { id: 'reviews', label: 'Avaliações', panel: 'product-reviews', selector: '#sn-tabs' },
 { id: 'product-locator', label: 'Localizar Assistência Técnica', panel: 'product-locator', selector: '[data-editor-section="product-locator"]', optional: true },footer];
export const homeSections: EditorSection[] = [header,
 { id: 'home-banner', label: 'Banner principal', panel: 'home-banner', selector: '[data-editor-section="home-banner"]' },
 { id: 'home-marquee', label: 'Texto rolante', panel: 'home-marquee', selector: '[data-editor-section="home-marquee"]' },
 { id: 'home-collection', label: 'Lista de coleção', panel: 'home-collection', selector: '[data-editor-section="home-collection"]' },
 { id: 'home-benefits', label: 'Destaques informativos', panel: 'home-benefits', selector: '[data-editor-section="home-benefits"]' },footer];
export const EDITOR_PAGES: EditorPage[] = [
 { id: 'home', label: 'Página inicial', category: 'Loja', path: '/', sections: homeSections },
 { id: 'product', label: 'Página de produto', category: 'Loja', path: '/produto/', product: true, sections: productSections },
 { id: 'tracking', label: 'Rastrear pedido', category: 'Loja', path: '/rastrear-pedido', sections: [{ id: 'tracking', label: 'Textos da página de rastreamento', panel: 'tracking', selector: 'main' }] },
 { id: 'cart', label: 'Carrinho', category: 'Compra', path: '/produto/', product: true, sections: [{ id: 'cart', label: 'Carrinho lateral', panel: 'cart-drawer', selector: '[data-side-cart]' }] },
 { id: 'new-checkout', label: 'Checkout Yever', category: 'Compra', path: '/checkout-v1', product: true, sections: NC_EDITOR_SECTIONS.map(s => ({ id: `nc-${s.key}`, label: s.label, panel: 'new-checkout' as const, selector: `[data-nc="${s.key}"]` })) },
 { id: 'pix', label: 'Página de pagamento Pix', category: 'Compra', path: '/pix/', transactional: true, sections: [header,{ id:'pix', label: 'Instruções do pagamento Pix', panel:'readonly', selector:'main' }] },
 { id: 'confirmed', label: 'Página de pedido confirmado', category: 'Compra', path: '/pedido-confirmado', transactional: true, sections: [{ id:'order', label:'Confirmação do pedido', panel:'readonly', selector:'main' }] },
];
export function findEditorPage(id: string): EditorPage { return EDITOR_PAGES.find(p => p.id === id) ?? EDITOR_PAGES[0] as EditorPage; }
export function editorPreviewPath(page: EditorPage, storeSlug: string, productSlug: string): string {
 if (page.id === 'product' || page.id === 'cart') return `/produto/${encodeURIComponent(productSlug)}`;
 return page.path;
}

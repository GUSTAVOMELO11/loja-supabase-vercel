import { removeRetiredProductSections } from './llp20-product-page';
import { prepareStoreAssistance } from './service-assistance';
import { keepStoreProductBadges } from './gallery-badge';
import { createServerFn } from '@tanstack/react-start';
import { cleanCollectionProducts } from '@/lib/collection-product-references';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { productPurchaseSchema } from '@/lib/product-purchase';
import { productPaymentOptionsSchema } from '@/lib/product-payment-options';
import { homeSectionSchema, assertSectionCollections } from '@/lib/home-sections';
import { premiumHeaderSchema } from '@/lib/header-premium';
import { storeTypographySchema } from '@/lib/store-fonts';
import { protectPublishedBranding } from './theme-editor-draft';
import { storeFooterSchema } from '@/lib/store-footer';
import { policyPageSchema } from '@/lib/policy-page';
import { tickerSchema } from '@/lib/announcement-ticker';
import { marqueeLookSchema, marqueeSpacingSchema } from '@/lib/home-marquee';
import { bannerLayoutSchema } from '@/lib/home-banner-layout';
import { collectionListSchema } from '@/lib/collection-list';
import { collectionFiltersSchema } from '@/lib/collection-filters';
import { prepareCollectionCardFinish } from '@/lib/product-card';
import { storeDiscountsSchema } from '@/lib/store-discounts';
import { productTitleSchema } from '@/lib/product-title';
import { productGallerySchema } from '@/lib/product-gallery';
import { cartDrawerSchema } from '@/lib/cart-drawer';
import { MAX_COLLECTION_PAGE_SIZE } from '@/lib/collection-page';
import { headerGradientSchema } from '@/lib/header-gradient';
import { newCheckoutSchema } from '@/lib/new-checkout';
import { storeShippingSchema } from '@/lib/shipping';
import { productInfoSchema } from '@/lib/product-info';
import { productLocatorSchema } from '@/lib/product-locator';
import { keepStoreExternal, productReviewsSchema } from '@/lib/product-reviews';
import { applyReviewPurchaseChecks, keepStoreProductPages, productPagesSchema, reviewPurchaseOrderIds, type ReviewOrder } from '@/lib/product-custom-page';
const headerSchema = z.object({
 model:z.literal('premium').catch('premium').optional(), premium:premiumHeaderSchema.optional(), ticker:tickerSchema.optional(), announcement_enabled:z.boolean().optional(), announcements:z.array(z.string().max(500)).max(10).optional(),
 topbar_bg:z.string().regex(/^#[0-9a-f]{6}$/i).optional(), topbar_text_color:z.string().regex(/^#[0-9a-f]{6}$/i).optional(), header_bg:z.string().regex(/^#[0-9a-f]{6}$/i).optional(), icon_color:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
 topbar_height:z.number().min(24).max(80).optional(),header_height:z.number().min(44).max(120).optional(),logo_size:z.number().min(16).max(80).optional(),show_search:z.boolean().optional(),show_cart:z.boolean().optional(),show_menu:z.boolean().optional(),
 logo_width_mobile:z.number().int().min(60).max(170).optional(),logo_width_desktop:z.number().int().min(80).max(300).optional(),
 gradient_line:headerGradientSchema.optional(),
 drawer:z.object({
  logo_url:z.string().max(1000).nullish(),search_enabled:z.boolean().optional(),search_placeholder:z.string().max(80).optional(),search_icon:z.boolean().optional(),
  search_bg:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),search_border:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),search_text:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  tab1_label:z.string().max(30).optional(),tab2_label:z.string().max(30).optional(),default_tab:z.union([z.literal(1),z.literal(2)]).optional(),
  tab1_links:z.array(z.object({label:z.string().max(80),href:z.string().max(500),page:z.string().max(120).optional(),icon:z.enum(['none','heart','user','home','cart','document','phone','arrow','category','truck','package']).optional(),hidden:z.boolean().optional()})).max(30).optional(),
  tab2_links:z.array(z.object({label:z.string().max(80),href:z.string().max(500),page:z.string().max(120).optional(),icon:z.enum(['none','heart','user','home','cart','document','phone','arrow','category','truck','package']).optional(),hidden:z.boolean().optional()})).max(30).optional(),
  icons_enabled:z.boolean().optional(),bg:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),text:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),active:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),divider:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),item_spacing:z.number().int().min(8).max(32).optional(),
 }).optional(),
});
const hex=z.string().regex(/^#[0-9a-f]{6}$/i);
const homeSchema=z.object({
 collection_filters:collectionFiltersSchema.optional(),
 collection_list:collectionListSchema.optional(),
 palette_version:z.enum(['black-red-v1','vivellar-solar-dusk-v1','florita-rose-v1','florita-wine-cream-v1']).optional(),
 branding_revision:z.string().max(80).optional(),
 banner_layout:bannerLayoutSchema.optional(),
 sections:z.array(homeSectionSchema).optional(),section_order:z.array(z.string().max(80)).optional(),
 deleted_sections:z.array(z.string().max(80)).optional(),section_visibility:z.record(z.string().max(80),z.boolean()).optional(),
 banners:z.array(z.object({image:z.string().max(1000),desktop_image:z.string().max(1000).nullish(),mobile_image:z.string().max(1000).nullish(),link:z.string().max(500).optional()})).max(8).optional(),
 marquee_enabled:z.boolean().optional(),marquee_items:z.array(z.string().max(120)).max(12).optional(),marquee_bg:hex.optional(),marquee_text:hex.optional(),marquee_look:marqueeLookSchema.optional(),marquee_spacing:marqueeSpacingSchema.optional(),
 collection_enabled:z.boolean().optional(),collection_title:z.string().max(80).optional(),collection_cards_enabled:z.boolean().optional(),collection_icon_color:hex.optional(),collection_card_radius:z.number().int().min(0).max(40).optional(),collection_card_size:z.number().int().min(50).max(100).optional(),collection_card_box:z.number().int().min(50).max(150).optional(),collection_card_border:z.number().int().min(0).max(3).optional(),collection_cards_layout:z.enum(['grid','carousel']).optional(),
 collections:z.array(z.object({id:z.string().max(40),title:z.string().max(80),enabled:z.boolean(),product_ids:z.array(z.string().uuid()),icon:z.string().max(40).optional(),icon_label:z.string().max(160).optional(),description:z.string().max(300).optional(),image:z.string().max(1000).nullish(),slug:z.string().max(80).optional(),link_collection_id:z.string().max(40).optional(),page_layout:z.enum(['grid','carousel']).optional(),page_size:z.number().int().min(1).max(MAX_COLLECTION_PAGE_SIZE).optional()})).optional(),
 benefits_enabled:z.boolean().optional(),benefits:z.array(z.object({title:z.string().max(60),text:z.string().max(160)})).max(6).optional(),
 typography:storeTypographySchema.optional(),
 footer:storeFooterSchema.optional(),
 policy_page:policyPageSchema.optional(),
 product_purchase:productPurchaseSchema.optional(),
 product_payment_options:productPaymentOptionsSchema.optional(),
 discounts:storeDiscountsSchema.optional(),
 product_title:productTitleSchema.optional(),
 product_gallery:productGallerySchema.optional(),
 cart_drawer:cartDrawerSchema.optional(),
 new_checkout:newCheckoutSchema.optional(),
 shipping:storeShippingSchema.optional(),
 product_info:productInfoSchema.optional(),
 product_pages:productPagesSchema.optional(),
 product_locator:productLocatorSchema.optional(),
 product_reviews:productReviewsSchema.optional(),
});
const trackingPageSchema=z.object({
 title:z.string().max(80).optional(),subtitle:z.string().max(200).optional(),input_label:z.string().max(80).optional(),
 input_placeholder:z.string().max(80).optional(),button_label:z.string().max(40).optional(),security_note:z.string().max(300).optional(),
});
const snapshotSchema=z.object({
 favicon_url:z.string().trim().max(2000).nullish(),
 name:z.string().trim().min(1).max(100).optional(),tagline:z.string().max(500).nullish(),logo_url:z.string().nullish(),avatar_url:z.string().nullish(),footer_logo_url:z.string().nullish(),banner_url:z.string().nullish(),banner_link:z.string().nullish(),cover_url:z.string().nullish(),show_footer:z.boolean().optional(),footer_text:z.string().max(5000).nullish(),header:headerSchema.optional(),home:homeSchema.optional(),tracking_page:trackingPageSchema.optional(),
 checkout:z.object({primary_color:z.string().optional(),logo_url:z.string().nullish(),mobile_header_enabled:z.boolean().optional()}).optional(),
});
/** Appearance and explicitly edited store shipping; gateway activation stays separate. */
export const publishEditorTheme=createServerFn({method:'POST'}).middleware([requireAdminAuth]).inputValidator((input:unknown)=>z.object({store_id:z.string().uuid(),snapshot:snapshotSchema,label:z.string().max(80)}).parse(input)).handler(async({data,context})=>{
 const {data:admin,error:roleError}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(roleError||!admin) throw new Error('Acesso restrito ao administrador.');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {data:store,error}=await supabaseAdmin.from('store_settings').select('name, logo_url, footer_logo_url, favicon_url, show_footer, checkout, header, tracking_page, home').eq('id',data.store_id).single();
 if(error||!store) throw new Error('Loja não encontrada.');
 data.snapshot=protectPublishedBranding(store as unknown as Parameters<typeof protectPublishedBranding>[0],data.snapshot as import('./admin.functions').ThemeSnapshot);
 const {data:pages,error:pagesError}=await context.supabase.from('store_pages').select('id').eq('store_id',data.store_id);
 if(pagesError)throw new Error('Não foi possível validar os vínculos de páginas.');
 const allowedPages=new Set(['home','privacy','refund','shipping','terms','tracking',...(pages??[]).map(p=>p.id)]);
 const linkedPages=[...(data.snapshot.header?.drawer?.tab1_links??[]),...(data.snapshot.header?.drawer?.tab2_links??[]),...(data.snapshot.home?.footer?.tabs.items.flatMap(t=>t.links)??[])];
 if(linkedPages.some(l=>l.page&&!l.page.startsWith('collection:')&&!allowedPages.has(l.page)))throw new Error('Uma página vinculada está indisponível. Atualize os links antes de publicar.');
 assertSectionCollections(data.snapshot.home?.sections??[],data.snapshot.home?.collections??[]);
 const productIds=[...new Set((data.snapshot.home?.collections??[]).flatMap(collection=>collection.product_ids))];
 if(productIds.length){
  const {data:products,error:productsError}=await supabaseAdmin.from('products').select('id,store_id').in('id',productIds);
  if(productsError)throw new Error('Não foi possível verificar os produtos das coleções.');
  if(data.snapshot.home?.collections) data.snapshot.home.collections=cleanCollectionProducts(data.store_id,data.snapshot.home.collections,products??[]);
 }
 const offerId=data.snapshot.home?.new_checkout?.offer?.product_id;
 if(offerId){
  // Oferta adicional do Novo Checkout: só um produto desta loja.
  const {data:owned}=await supabaseAdmin.from('products').select('id').eq('store_id',data.store_id).eq('id',offerId).maybeSingle();
  if(!owned)throw new Error('O produto da oferta adicional não pertence a esta loja.');
 }
 const badgeIds=Object.keys(data.snapshot.home?.product_gallery?.product_badges??{});
 if(data.snapshot.home?.product_gallery?.product_badges&&badgeIds.length){
  // Selo Promocional por produto: só produtos desta loja.
  const {data:owned,error:badgeError}=await supabaseAdmin.from('products').select('id').eq('store_id',data.store_id).in('id',badgeIds);
  if(badgeError)throw new Error('Não foi possível verificar os selos dos produtos.');
  data.snapshot.home.product_gallery.product_badges=keepStoreProductBadges(data.snapshot.home.product_gallery.product_badges,(owned??[]).map(p=>p.id));
 }
 const pageIds=Object.keys(data.snapshot.home?.product_pages??{});
 if(data.snapshot.home?.product_pages&&pageIds.length){
  // Página Personalizada: só produtos desta loja; páginas de produtos excluídos/alheios são descartadas.
  const {data:owned,error:ownedError}=await supabaseAdmin.from('products').select('id').eq('store_id',data.store_id).in('id',pageIds);
  if(ownedError)throw new Error('Não foi possível verificar as páginas personalizadas dos produtos.');
  data.snapshot.home.product_pages=removeRetiredProductSections(keepStoreProductPages(data.snapshot.home.product_pages,(owned??[]).map(p=>p.id)),data.store_id);
  // Selo "Comprador verificado": revalida cada avaliação contra pedidos pagos reais; sem comprovação, o selo sai.
  const orderIds=reviewPurchaseOrderIds(data.snapshot.home.product_pages);
  let orders:ReviewOrder[]=[];
  if(orderIds.length){
   const {data:rows,error:ordersError}=await supabaseAdmin.from('orders').select('id,store_id,product_id,product_snapshot,status,customer').eq('store_id',data.store_id).in('id',orderIds);
   if(!ordersError) orders=(rows??[]).map(r=>({id:r.id,store_id:r.store_id,product_id:r.product_id,product_snapshot:r.product_snapshot,status:r.status,customer_name:String((r.customer as {name?:unknown}|null)?.name??'')}));
  }
  data.snapshot.home.product_pages=applyReviewPurchaseChecks(data.snapshot.home.product_pages,data.store_id,orders);
 }
 const extIds=Object.keys(data.snapshot.home?.product_reviews?.external??{});
 if(data.snapshot.home?.product_reviews&&extIds.length){
  // Notas externas das Avaliações: só de produtos desta loja.
  const {data:owned,error:ownedError}=await supabaseAdmin.from('products').select('id').eq('store_id',data.store_id).in('id',extIds);
  if(ownedError)throw new Error('Não foi possível verificar as notas externas dos produtos.');
  data.snapshot.home.product_reviews=keepStoreExternal(data.snapshot.home.product_reviews,(owned??[]).map(p=>p.id));
 }
 if(data.snapshot.home)data.snapshot.home=prepareCollectionCardFinish(prepareStoreAssistance({id:data.store_id,home:data.snapshot.home as import('./product-types').HomeSettings})).home;
 const {checkout,header,home,tracking_page,...visual}=data.snapshot;
 // Old theme snapshots never erase shipping configured after they were saved.
 if(home&&home.shipping===undefined){const saved=(store.home as import('./product-types').HomeSettings|null)?.shipping;if(saved!==undefined)home.shipping=saved;}
 const patch={...visual,...(checkout?{checkout:{...(store.checkout as object),...checkout}}:{}),...(header?{header:{...(store.header as object),...header}}:{}),...(home?{home}:{}) ,...(tracking_page?{tracking_page:{...((store.tracking_page as object)??{}),...tracking_page}}:{})};
 // Theme version history was retired: publishing no longer stores snapshots.
 const {error:saveError}=await supabaseAdmin.from('store_settings').update(patch as never).eq('id',data.store_id);
 if(saveError) throw new Error('Não foi possível publicar a aparência da loja.');
 return {ok:true};
});

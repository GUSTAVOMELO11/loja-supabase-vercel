import { storeHomePath } from '@/lib/storefront-urls';
import { applyStorePalette } from '@/lib/store-palette';
import { prepareHeaderGradientLine } from '@/lib/header-gradient';
import { HeaderGradientProperties } from './HeaderGradientProperties';
import { prepareStoreInfoBadges } from '@/lib/info-badges';
import { prepareStoreAssistance } from '@/lib/service-assistance';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { HomeMarqueeProperties } from '@/components/admin/HomeMarqueeProperties';
import { HomeBannerLayoutProperties } from '@/components/admin/HomeBannerLayoutProperties';
import { CartDrawerProperties } from '@/components/admin/CartDrawerProperties';
import { NewCheckoutProperties } from '@/components/admin/NewCheckoutProperties';
import { HeaderModelPicker } from '@/components/admin/HeaderModelPicker';
import { FaviconField } from '@/components/admin/FaviconField';
import { CollectionListAppearance } from '@/components/admin/CollectionListAppearance';
import { resolveCollectionList } from '@/lib/collection-list';
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileText, Folder, BarChart3, Check, ChevronRight, CreditCard, Image as ImageIcon, Loader2, MessageCircle, Monitor, Package, Palette, PanelBottom, PanelLeft, Plug, Plus, Save, Search, Settings2, Smartphone, Truck, Type, Undo2, Eye, EyeOff, LockKeyhole, Layers, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel } from "@/components/ui/select";
import { adminOverview, listAdminStores, getAdminStore, uploadProductImage, type ThemeSnapshot } from "@/lib/admin.functions";
import { publishEditorTheme } from "@/lib/theme-editor.functions";
import { listTrackingIntegrations } from "@/lib/tracking.functions";
import { editorDraftKey, mergeVisualSnapshot, restoreEditorDraft } from "@/lib/theme-editor-draft";
import { EDITOR_PAGES, findEditorPage, type EditorSection } from "@/lib/theme-editor-registry";
import type { StoreDraft } from "@/components/admin/StorePageManager";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_HOME } from "@/components/sn/SnHome";
import { DEFAULT_COLLECTION_ICON_COLOR, COLLECTION_ICONS } from "@/lib/collection-icons";
import type { HomeSettings, MenuDrawerIcon, MenuDrawerLink, MenuDrawerSettings, StoreSettings } from "@/lib/product-types";
import { DRAWER_ICONS, defaultDrawer } from "@/components/sn/SnMenuDrawer";
import { BANNER_FORMATS, matchesBannerFormat } from "@/lib/banner-formats";
import { Slider } from "@/components/ui/slider";
import { CollectionIconLinks } from "./CollectionIconLinks";
import { HEADER_LOGO_FORMAT, HEADER_LOGO_LIMITS } from "@/lib/header-logo";
import { premiumHeaderConfig } from "@/lib/header-premium";
import { HeaderMenuDestination } from "./HeaderMenuDestination";
import { CatalogManager } from "@/components/admin/catalog/CatalogManager";
import { CollectionsManager } from "@/components/admin/CollectionsManager";
import { HomeSectionsTree, HomeSectionPicker, HomeSectionProperties } from "@/components/admin/HomeSectionsEditor";
import { StoreUtmifyManager } from "@/components/admin/StoreUtmifyManager";
import { StorePaymentsManager } from "@/components/admin/StorePaymentsManager";
import { StoreWhatsappRecovery } from "@/components/admin/StoreWhatsappRecovery";
import { FontsCenter } from "@/components/admin/FontsCenter";
import { StorePagesCenter } from "@/components/admin/StorePagesCenter";
import { listStorePages } from "@/lib/store-pages.functions";
import { BUILTIN_PAGES } from "@/lib/store-pages";
import { DiscountsCenter } from "@/components/admin/DiscountsCenter";
import { ProductTitleProperties } from "@/components/admin/ProductTitleProperties";
import { ProductGalleryProperties } from "@/components/admin/ProductGalleryProperties";
import { FooterProperties } from "@/components/admin/FooterProperties";
import { TickerProperties } from "@/components/admin/TickerProperties";
import { ProductVariantsProperties } from "./ProductVariantsProperties";
import { ProductPaymentOptionsProperties } from "./ProductPaymentOptionsProperties";
import { ProductPurchaseProperties } from "@/components/admin/ProductPurchaseProperties";
import { ProductInfoProperties } from "@/components/admin/ProductInfoProperties";
import { ProductSectionsTree } from "@/components/admin/ProductSectionsTree";
import { createProductInfo } from "@/lib/product-info";
import { createProductLocator } from "@/lib/product-locator";
import { homeSectionVisible } from '@/lib/home-sections';
import { StandardLocatorPanel } from "@/components/admin/StandardLocatorPanel";
import { ProductRatingProperties, ProductReviewsProperties } from "@/components/admin/ProductReviewsProperties";
import { pickRoles } from "@/lib/store-fonts";
import { applyHomeDraftPatch, prepareCheckoutEditorDraft, type HomeDraftPatch } from "@/lib/checkout-editor-draft";

/** Cartões da Central de Integrações — cada um abre o módulo existente correspondente. */
const INTEGRATION_CARDS = [
 { id: "payment-gateways", title: "Gateways de pagamento", desc: "Pix, cartão e provedores de reserva", icon: CreditCard, keywords: "pix cartão gateway pagamento provedor reserva" },
 { id: "utmify-pixels", title: "Integração UTMify", desc: "Rastreamento de campanhas e conversões", icon: BarChart3, keywords: "utmify pixel rastreamento campanha conversão meta eventos" },
 { id: "tracking-integrations", title: "Rastreamento de pedidos", desc: "Transportadoras e plataformas de rastreio", icon: Truck, keywords: "rastreamento transportadora pedido rastreio entrega" },
 { id: "whatsapp-pix", title: "WhatsApp e Recuperação de Pix", desc: "Conexão WhatsApp e recuperação de pagamentos pendentes", icon: MessageCircle, keywords: "whatsapp recuperação pix plugsend mensagem automática" },
] as const;
type Section = "header" | "banner" | "colors" | "footer" | "product" | "home-banner" | "home-marquee" | "home-collection" | "home-benefits" | "tracking";
type Device = "mobile" | "desktop";
function themeSnapshot(draft: StoreDraft): ThemeSnapshot {
 return { name:draft.name,tagline:draft.tagline,logo_url:draft.logo_url,...(draft.favicon_url!==undefined?{favicon_url:draft.favicon_url}:{}),avatar_url:draft.avatar_url,footer_logo_url:draft.footer_logo_url,banner_url:draft.banner_url,banner_link:draft.banner_link,cover_url:draft.cover_url,show_footer:draft.show_footer!==false,footer_text:draft.footer_text,header:{...draft.header},home:{...DEFAULT_HOME,...draft.home},tracking_page:{...draft.tracking_page},checkout:{primary_color:draft.checkout?.primary_color??"",logo_url:draft.checkout?.logo_url??null,mobile_header_enabled:draft.checkout?.mobile_header_enabled===true} };
}
const INTEGRATION_SUBPAGES=["payment-gateways","utmify-pixels","tracking-integrations","whatsapp-pix"];
const EXTRA_PAGES=["store-pages","discounts","fonts","integrations","catalog-products","catalog-collections","payment-gateways","utmify-pixels","tracking-integrations","whatsapp-pix"];
export function ThemeEditor({ storeId, onStoreChange, initialPage, onPageChange }: { storeId: string; onStoreChange: (id: string) => void; initialPage?: string | undefined; onPageChange?: (id: string) => void }) {
 const overviewFn=useServerFn(adminOverview),storeFn=useServerFn(getAdminStore),publishFn=useServerFn(publishEditorTheme),uploadFn=useServerFn(uploadProductImage);
 const storesFn=useServerFn(listAdminStores);
 const pagesFn=useServerFn(listStorePages);
 const {data:pageData}=useQuery({queryKey:["store-pages",storeId],queryFn:()=>pagesFn({data:{store_id:storeId}})});
 const availablePages=(pageData?.pages??[]).filter(p=>BUILTIN_PAGES.some(b=>b.id===p.id)||pageData?.published.some(l=>l.id===p.id));
 const {data:storeList}=useQuery({queryKey:["admin-stores"],queryFn:()=>storesFn()});
 const stores=useMemo(()=>storeList?.stores??[],[storeList]);
 const selectedStoreId=storeId;
 const {data:overview,refetch:refetchOverview}=useQuery({queryKey:["admin-overview",storeId],queryFn:()=>overviewFn({data:{store_id:storeId}})});
 const {data:storeData,isLoading}=useQuery({queryKey:["admin-store",selectedStoreId],enabled:!!selectedStoreId,queryFn:()=>{if(!selectedStoreId)throw new Error("Selecione uma loja.");return storeFn({data:{id:selectedStoreId}});}});
 const [draft,setDraft]=useState<StoreDraft|null>(null),[published,setPublished]=useState<StoreDraft|null>(null);
 const [pageId,setPageId]=useState("home"),[productSlug,setProductSlug]=useState("");
 const [sectionId,setSectionId]=useState("header"),[device,setDevice]=useState<Device>("desktop");
 const [publishing,setPublishing]=useState(false),[themeSettings,setThemeSettings]=useState(false);
 const [mobilePanel,setMobilePanel]=useState<"sections"|"preview"|"properties">("sections");
 const [savedAt,setSavedAt]=useState<string|null>(null),[lastSaved,setLastSaved]=useState("");
 const previousBanners=useRef<string | undefined>(undefined);
 const storageKey=useRef("");const loadedFor=useRef("");const frame=useRef<HTMLIFrameElement>(null);
 const page=findEditorPage(pageId);const currentSection=page.sections.find(s=>s.id===sectionId)??page.sections[0];
 const gatewaysView=pageId==="payment-gateways"||pageId==="tracking-integrations"||pageId==="catalog-products"||pageId==="utmify-pixels"||pageId==="whatsapp-pix"||pageId==="integrations";
 const collectionsView=pageId==="catalog-collections"&&!themeSettings;
 const pagesView=pageId==="store-pages";const discountsView=pageId==="discounts";const centerView=pageId==="fonts"||discountsView||pagesView;const fontsView=pageId==="fonts";const fullView=gatewaysView||centerView;
 const internalView=EXTRA_PAGES.includes(pageId);
 const lastEditorPage=useRef("home"),backOrigin=useRef<Record<string,string>>({}),prevPage=useRef(pageId);
 useEffect(()=>{const from=prevPage.current;prevPage.current=pageId;if(!EXTRA_PAGES.includes(pageId)){lastEditorPage.current=pageId;return;}if(from===pageId)return;backOrigin.current[pageId]=from==="integrations"&&INTEGRATION_SUBPAGES.includes(pageId)?"integrations":lastEditorPage.current;},[pageId]);
 function goBack(){const target=backOrigin.current[pageId]??lastEditorPage.current;const targetPage=findEditorPage(target);
  if(!internalView){setSectionId(page.sections[0]?.id??'header');setSelectedCard('');setMobilePanel('preview');return;}
  setPageId(target);
  if(!EXTRA_PAGES.includes(target)){const keep=targetPage.sections.some(s=>s.id===sectionId)||(target==="home"&&(sectionId==="header"||sectionId==="footer"||!!draft?.home?.sections?.some(s=>s.id===sectionId)));if(!keep){setSectionId(targetPage.sections[0]?.id??'header');setSelectedCard('');}}
  setThemeSettings(false);setMobilePanel('preview');}
 const products=storeData?.products??[];
 const [frameReady,setFrameReady]=useState(false);
 const [selectedCard,setSelectedCard]=useState("");
 const customSection=draft?.home?.sections?.find(s=>s.id===sectionId);
 function selectCustom(id:string){if(pageId==="catalog-collections")setPageId("home");setSectionId(id);setSelectedCard("");setThemeSettings(false);setMobilePanel("properties");}
 function manageCollections(){setPageId("catalog-collections");setSectionId("header");setSelectedCard("");setThemeSettings(false);setMobilePanel("preview");}
 const snapshot=useMemo(()=>draft?themeSnapshot(draft):null,[draft]);
 const dirty=!!(draft&&published&&JSON.stringify(snapshot)!==JSON.stringify(themeSnapshot(published)));
 const unsaved=!!snapshot&&JSON.stringify(snapshot)!==lastSaved;
 useEffect(()=>{
  if(!storeData||!selectedStoreId||loadedFor.current===selectedStoreId)return;
  let cancelled=false;
  void supabase.auth.getUser().then(({data})=>{
   if(cancelled||!data.user)return;
   const initial=storeData.store as unknown as StoreDraft;storageKey.current=editorDraftKey(selectedStoreId,data.user.id);previousBanners.current=undefined;
   const stored=restoreEditorDraft(window.localStorage.getItem(storageKey.current));
   const storedPage=EDITOR_PAGES.find(p=>p.id===stored?.pageId);
   setPublished(initial);setDraft(prepareCheckoutEditorDraft(prepareStoreAssistance(prepareStoreInfoBadges(applyStorePalette(stored?mergeVisualSnapshot(initial,stored.snapshot):initial)))));
   setPageId(initialPage&&(EXTRA_PAGES.includes(initialPage)||EDITOR_PAGES.some(p=>p.id===initialPage))?initialPage:storedPage?.id??"home");setProductSlug(stored?.productSlug??storeData.products[0]?.slug??"");
   setSavedAt(stored?.savedAt??null);setLastSaved(JSON.stringify(stored?.snapshot??themeSnapshot(initial)));loadedFor.current=selectedStoreId;
  });return()=>{cancelled=true;};
 },[storeData,selectedStoreId]);
 useEffect(()=>{if(loadedFor.current===storeId&&onPageChange)onPageChange(pageId);},[pageId,draft!==null]);
 function sendPreview(){if(!draft)return;frame.current?.contentWindow?.postMessage({type:"theme-editor:update",state:{store:pageId==='new-checkout'?{...draft,pages:pageData?.published??[]}:draft,pageId,productSlug,device,selected:themeSettings?"":sectionId}},window.location.origin);}
 useEffect(()=>{
  function receive(event:MessageEvent){if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow)return;
   if(event.data?.type==="theme-editor:ready"){setFrameReady(true);sendPreview();}
   if(event.data?.type==="theme-editor:select"&&(page.sections.some(s=>s.id===event.data.section)||draft?.home?.sections?.some(s=>s.id===event.data.section))){setSectionId(event.data.section);setSelectedCard(event.data.card??"");setThemeSettings(false);}
  }window.addEventListener("message",receive);return()=>window.removeEventListener("message",receive);
 },[page,draft,productSlug,sectionId,device]);
 useEffect(()=>{if(frameReady)sendPreview();},[snapshot,pageId,productSlug,sectionId,frameReady,themeSettings,device]);
 function set<K extends keyof StoreDraft>(key:K,value:StoreDraft[K]){setDraft(current=>current?{...current,[key]:value}:current);}
 function setCheckout(patch:Record<string,unknown>){setDraft(current=>current?{...current,checkout:{...current.checkout,...patch}}:current);}
 function setHeader(patch:Record<string,unknown>){setDraft(current=>current?{...current,header:{...current.header,...patch}}:current);}
 function setHome(patch:HomeDraftPatch){setDraft(current=>current?{...current,home:applyHomeDraftPatch({...DEFAULT_HOME,...current.home},patch)}:current);}
 function saveDraft(){if(!draft||!storageKey.current)return;
  const at=new Date().toISOString();try{window.localStorage.setItem(storageKey.current,JSON.stringify({version:1,snapshot:themeSnapshot(draft),pageId,productSlug,savedAt:at}));setLastSaved(JSON.stringify(themeSnapshot(draft)));setSavedAt(at);toast.success("Rascunho salvo neste navegador.");}catch{toast.error("Não foi possível salvar o rascunho neste navegador.");}
 }
 function undo(){if(!published)return;previousBanners.current=JSON.stringify(themeSnapshot(published).home?.banners)??"null";setDraft(prepareCheckoutEditorDraft(published));setLastSaved(JSON.stringify(themeSnapshot(published)));window.localStorage.removeItem(storageKey.current);setSavedAt(null);}
 useEffect(()=>{
  if(!snapshot||!storageKey.current)return;
  const banners=JSON.stringify(snapshot.home);
  if(previousBanners.current===undefined){previousBanners.current=banners;return;}
  if(previousBanners.current===banners)return;
  const timer=window.setTimeout(()=>{
   try{const at=new Date().toISOString();window.localStorage.setItem(storageKey.current,JSON.stringify({version:1,snapshot,pageId,productSlug,savedAt:at}));previousBanners.current=banners;setSavedAt(at);setLastSaved(JSON.stringify(snapshot));}catch{toast.error("Não foi possível salvar os banners neste navegador.");}
  },400);
  return()=>window.clearTimeout(timer);
 },[snapshot,pageId,productSlug]);
 async function publish(){if(!draft||!selectedStoreId)return;setPublishing(true);try{
  await publishFn({data:{store_id:selectedStoreId,snapshot:themeSnapshot(draft),label:`Publicado em ${new Date().toLocaleString("pt-BR")}`}});
  setPublished(draft);setLastSaved(JSON.stringify(themeSnapshot(draft)));window.localStorage.removeItem(storageKey.current);setSavedAt(null);toast.success("Aparência publicada. Checkout ativo preservado.");
 }catch(error){toast.error(error instanceof Error?error.message:"Não foi possível publicar.");}finally{setPublishing(false);}}
 async function uploadImage(apply:(url:string)=>void,file?:File,favicon=false){if(!file)return;const targetStore=selectedStoreId;const allowed:ReadonlyArray<"image/jpeg"|"image/png"|"image/webp"|"image/gif"|"image/x-icon"|"image/vnd.microsoft.icon">=favicon?["image/jpeg","image/png","image/webp","image/x-icon","image/vnd.microsoft.icon"]:["image/jpeg","image/png","image/webp","image/gif"];
  if(!allowed.includes(file.type as typeof allowed[number])){toast.error(favicon?"Use PNG, JPG, WEBP ou ICO.":"Use JPG, PNG, WEBP ou GIF.");return;}
  const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]??"");reader.onerror=reject;reader.readAsDataURL(file);});
  try{const result=await uploadFn({data:{filename:file.name,contentType:file.type as typeof allowed[number],base64}});if(result.ok){if(!favicon||loadedFor.current===targetStore)apply(result.url);}else toast.error(result.error);}catch{toast.error("Não foi possível enviar a imagem.");}
 }
 function selectSection(s:EditorSection){if(pageId==="catalog-collections")setPageId("home");setSectionId(s.id);setThemeSettings(false);setMobilePanel("properties");}
 if(overview&&stores.length===0)return <p className="p-6 text-sm text-muted-foreground">Crie uma loja em Lojas para começar.</p>;
 if(!draft||!storeData||loadedFor.current!==storeId)return <div className="theme-editor grid h-dvh place-items-center bg-background text-foreground"><Loader2 className="animate-spin" aria-label="Carregando loja selecionada"/></div>;
 return <div className="theme-editor flex h-dvh flex-col overflow-hidden bg-background text-foreground">
  <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2">
   {(internalView||customSection||sectionId==='add')?<Button variant="ghost" size="icon" title={internalView?"Voltar à tela anterior do editor":"Voltar à página inicial"} aria-label={internalView?"Voltar à tela anterior do editor":"Voltar à página inicial"} onClick={goBack}><ArrowLeft size={18}/></Button>:<Button asChild variant="ghost" size="icon" title="Voltar ao painel"><Link to="/admin/loja/$storeId" params={{storeId}}><ArrowLeft size={18}/></Link></Button>}
   <Layers size={18} className="text-muted-foreground"/><span className="hidden text-sm font-semibold sm:block">Editor Visual</span>
   <span className="max-w-40 truncate text-xs font-semibold">{storeData?.store.name}</span>
   <span className="hidden items-center gap-1 text-xs text-muted-foreground xl:flex"><span className="size-1.5 rounded-full bg-success"/>{dirty?"Rascunho":"Publicado"}</span>
   <div className={`ml-auto ${gatewaysView?'hidden':'flex'} items-center gap-1`}>
    <div className={`hidden items-center rounded-md border border-border p-0.5 ${centerView?'':'sm:flex'}`}>{(["mobile","desktop"] as const).map(d=><Button key={d} variant={device===d?"secondary":"ghost"} size="icon" className="size-8" aria-label={d==="mobile"?"Visualização mobile":"Visualização desktop"} onClick={()=>setDevice(d)}>{d==="mobile"?<Smartphone size={16}/>:<Monitor size={16}/>}</Button>)}</div>
    {!centerView&&<Button asChild variant="outline" size="sm" title="Abrir a versão publicada da loja em uma nova aba"><a href={page.product&&productSlug?`/produto/${productSlug}`:storeHomePath(storeData?.store.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/><span className="hidden sm:inline">Loja publicada</span></a></Button>}
    <Button variant="ghost" size="icon" title="Desfazer alterações" aria-label="Desfazer" disabled={!dirty||publishing} onClick={undo}><Undo2 size={16}/></Button>
    {!centerView&&<Button variant="outline" size="sm" disabled={!unsaved||publishing} onClick={saveDraft} aria-label="Salvar rascunho"><Save size={15}/><span className="hidden sm:inline">Salvar rascunho</span></Button>}
    <Button size="sm" disabled={!dirty||publishing} onClick={()=>void publish()}>{publishing?<Loader2 className="animate-spin" size={14}/>:null}Publicar</Button>
   </div>
  </header>
  <div className={`grid ${fullView||collectionsView?'grid-cols-2':'grid-cols-3'} border-b border-border bg-card lg:hidden`}>{([['sections','Seções',PanelLeft],['preview',pagesView?'Páginas':discountsView?'Pagamento':fontsView?'Fontes':pageId==='catalog-products'?'Produtos':pageId==='integrations'?'Central':gatewaysView?'Gateways':collectionsView?'Coleções':'Prévia',Monitor],['properties','Propriedades',Settings2]] as const).filter(([id])=>!(fullView||collectionsView)||id!=='properties').map(([id,label,Icon])=><Button key={id} variant="ghost" className={`rounded-none text-xs ${mobilePanel===id?'bg-secondary':''}`} onClick={()=>setMobilePanel(id)}><Icon size={14}/>{label}</Button>)}</div>
  <div className="flex min-h-0 flex-1">
   <aside className={`${mobilePanel==='sections'?'flex':'hidden'} w-full shrink-0 flex-col border-r border-border bg-card lg:flex lg:w-[248px]`}>
    <div className="space-y-3 border-b border-border p-4">
     <label className="block text-[11px] font-medium uppercase text-muted-foreground">Visualizar página</label>
     <Select value={collectionsView||centerView?"home":pageId} onValueChange={id=>{setPageId(id);setSectionId(findEditorPage(id).sections[0]?.id??'header');setThemeSettings(false);if(id==='payment-gateways'||id==='tracking-integrations'||id==='catalog-products'||id==='utmify-pixels')setMobilePanel('preview');}}><SelectTrigger aria-label="Visualizar página" className="text-xs"><SelectValue/></SelectTrigger><SelectContent><>{['Loja'].map(category=><SelectGroup key={category}>{category!=='Loja'&&<SelectLabel>{category}</SelectLabel>}{category==='Loja'&&<SelectLabel>Seções</SelectLabel>}{EDITOR_PAGES.filter(p=>p.category===category).map(p=><SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectGroup>)}<SelectGroup><SelectLabel>Catálogo</SelectLabel><SelectItem value="catalog-products">Produtos</SelectItem></SelectGroup>{['Compra'].map(category=><SelectGroup key={category}><SelectLabel>{category}</SelectLabel>{EDITOR_PAGES.filter(p=>p.category===category).map(p=><SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectGroup>)}</></SelectContent></Select>
     {!fullView&&page.product&&products.length>0&&<select aria-label="Produto da prévia" value={productSlug} onChange={e=>setProductSlug(e.target.value)} className="h-8 w-full rounded-md border border-input bg-card px-2 text-xs">{products.map(p=><option key={p.id} value={p.slug}>{p.title}</option>)}</select>}
    </div>
    {pagesView?<div className="p-4 text-xs font-semibold">Páginas da Loja</div>:discountsView?<div className="p-4 text-xs text-muted-foreground"><h2 className="font-semibold text-foreground">Condições de Pagamento</h2><p className="mt-3">Desconto no Pix e parcelamento no cartão da loja. As escolhas ficam no rascunho até você publicar.</p></div>:fontsView?<div className="p-4 text-xs text-muted-foreground"><h2 className="font-semibold text-foreground">Fontes</h2><p className="mt-3">Tipografia da vitrine. As escolhas ficam no rascunho até você publicar.</p></div>:gatewaysView?<div className={`p-4 text-xs text-muted-foreground ${pageId==="catalog-products"?"min-h-0 flex-1 overflow-y-auto":""}`}><h2 className="font-semibold text-foreground">{pageId==="catalog-products"?"Catálogo":pageId==="integrations"?"Central de Integrações":"Integrações"}</h2><p className="mt-3">{pageId==="catalog-products"?"Produtos cadastrados na loja. Os mesmos dados da área Produtos.":pageId==="integrations"?"Gerencie suas conexões e automações.":"Configuração administrativa da loja selecionada"}</p>{pageId==="catalog-products"&&<div id="catalog-product-sections-slot" className="mt-4"/>}{pageId!=="catalog-products"&&pageId!=="integrations"&&<Button variant="ghost" className="mt-3 w-full justify-start px-0 text-xs" onClick={()=>{setPageId('integrations');setMobilePanel('preview');}}><Plug size={14}/>Voltar à Central de Integrações</Button>}</div>:<>
    <div className="flex items-center justify-between px-4 py-3"><h2 className="text-xs font-semibold">{page.label}</h2><Layers size={14} className="text-muted-foreground"/></div>
    <nav aria-label="Seções da página" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2">
     {(pageId==='home'||collectionsView)?<><div className={`flex items-center rounded-md ${sectionId==='header'?'bg-secondary':''}`}><LockKeyhole size={11} className="ml-2 text-muted-foreground"/><Button variant="ghost" className="h-11 flex-1 justify-start text-xs" onClick={()=>selectCustom('header')}>Cabeçalho</Button></div><HomeSectionsTree home={draft.home??{}} selected={sectionId} cardId={selectedCard} setHome={setHome} onSelect={selectCustom} onCard={(id,card)=>{selectCustom(id);setSelectedCard(card);}} onBuiltin={selectSection}/><div className="flex items-center"><LockKeyhole size={11} className="ml-2 text-muted-foreground"/><Button variant="ghost" className="h-11 flex-1 justify-start text-xs" onClick={()=>selectCustom('footer')}>Rodapé</Button></div></>:pageId==='product'?<ProductSectionsTree home={draft.home??{}} selected={themeSettings?'':sectionId} onSelect={selectSection} setHome={setHome} onDeleted={()=>setSectionId('price')}/>:page.sections.map(s=><div key={s.id} className={`flex items-center rounded-md ${sectionId===s.id&&!themeSettings?'bg-secondary':''}`}>
      <LockKeyhole size={11} className="ml-2 shrink-0 text-muted-foreground" aria-label="Estrutura protegida"/>
      <Button variant="ghost" className="h-11 min-w-0 flex-1 justify-start gap-2 px-2 text-xs font-medium" onClick={()=>selectSection(s)}><Layers size={14} className="shrink-0 text-muted-foreground"/><span className="truncate">{s.label}</span></Button>
      <ChevronRight size={13} className="mr-2 shrink-0 text-muted-foreground"/>
     </div>)}
     <Button variant="ghost" className="mt-3 w-full justify-start text-xs" onClick={()=>{setSectionId('add');setThemeSettings(false);setMobilePanel('properties');}}><Plus size={15}/>Adicionar seção</Button>
    </nav>
    </>}
    <div className="mt-auto space-y-1 border-t border-border p-2">
     <Button variant="ghost" className={`w-full justify-start text-xs ${pagesView?'bg-secondary':''}`} onClick={()=>{setPageId('store-pages');setThemeSettings(false);setMobilePanel('preview');}}><FileText size={15}/>Páginas da Loja<ChevronRight size={14} className="ml-auto text-muted-foreground"/></Button>
     <Button variant="ghost" className={`w-full justify-start text-xs ${discountsView?'bg-secondary':''}`} onClick={()=>{setPageId('discounts');setThemeSettings(false);setMobilePanel('preview');}}><CreditCard size={15}/>Condições de Pagamento<ChevronRight size={14} className="ml-auto text-muted-foreground"/></Button>
     <Button variant="ghost" className={`w-full justify-start text-xs ${fontsView?'bg-secondary':''}`} onClick={()=>{setPageId('fonts');setThemeSettings(false);setMobilePanel('preview');}}><span aria-hidden className="w-[15px] text-center text-[13px] font-bold leading-none">Aa</span>Fontes<ChevronRight size={14} className="ml-auto text-muted-foreground"/></Button>
     <Button variant="ghost" className={`w-full justify-start text-xs ${pageId==='catalog-products'?'bg-secondary':''}`} onClick={()=>{setPageId('catalog-products');setThemeSettings(false);setMobilePanel('preview');}}><Package size={15}/>Produtos<ChevronRight size={14} className="ml-auto text-muted-foreground"/></Button>
     <Button variant="ghost" className={`w-full justify-start text-xs ${pageId==='catalog-collections'?'bg-secondary':''}`} onClick={manageCollections}><Folder size={15}/>Coleções<ChevronRight size={14} className="ml-auto text-muted-foreground"/></Button>
     <Button variant="ghost" className={`w-full justify-start text-xs ${pageId==='integrations'?'bg-secondary':''}`} onClick={()=>{setPageId('integrations');setThemeSettings(false);setMobilePanel('preview');}}><Plug size={15}/>Integrações<ChevronRight size={14} className="ml-auto text-muted-foreground"/></Button>
    </div>
    {!gatewaysView&&<div className="border-t border-border p-2"><Button variant="ghost" className={`w-full justify-start text-xs ${themeSettings?'bg-secondary':''}`} onClick={()=>{if(collectionsView||centerView)setPageId('home');setThemeSettings(true);setMobilePanel('properties');}}><Settings2 size={16}/>Configurações do tema<ChevronRight size={14} className="ml-auto"/></Button></div>}
   </aside>
   {fullView?<main className={`${mobilePanel==='preview'?'block':'hidden'} min-w-0 flex-1 overflow-y-auto bg-surface lg:block`}>{pagesView?<StorePagesCenter key={storeId} store={{...draft,pages:availablePages} as unknown as StoreSettings} upload={uploadImage} onTracking={()=>{setPageId('tracking');setSectionId('tracking');setMobilePanel('properties');}}/>:discountsView?<DiscountsCenter key={storeId} draft={draft} published={published} products={(overview?.products??[]).filter(p=>p.store_id===storeId) as never} onSave={discounts=>setHome({discounts})}/>:fontsView?<FontsCenter key={JSON.stringify(pickRoles(draft.home?.typography))} storeId={storeId} draft={draft} onSave={roles=>setHome({typography:{...roles,...(draft.home?.typography?.saved?{saved:draft.home.typography.saved}:{})}})} onSaveCombinations={saved=>setHome({typography:{...(draft.home?.typography??{}),saved}})}/>:pageId==="integrations"?<IntegrationsCentral onOpen={id=>{setPageId(id);setMobilePanel('preview');}}/>:pageId==="catalog-products"?<main className="mx-auto max-w-[1180px] px-3 py-5 sm:px-5">{overview?<CatalogManager key={storeId} storeId={storeId} products={overview.products as never} stores={stores.filter(s=>s.id===storeId).map(s=>({id:s.id,name:s.name}))} collections={(storeData?.store as unknown as StoreDraft|undefined)?.home?.collections?.map(c=>({id:c.id,title:c.title,product_ids:c.product_ids}))??[]} onChanged={refetchOverview} customPage={{pages:draft.home?.product_pages,setPages:product_pages=>setHome({product_pages}),draftStore:draft as unknown as StoreSettings,dirty,savedAt,publishing,onPublish:()=>void publish(),onPreviewInEditor:slug=>{setPageId("product");setProductSlug(slug);setSectionId(findEditorPage("product").sections[0]?.id??"header");setSelectedCard("");setThemeSettings(false);setMobilePanel("preview");}}}/>:<Loader2 className="animate-spin"/>}</main>:selectedStoreId?(pageId==="utmify-pixels"?<div className="mx-auto w-full max-w-[1600px] p-3 sm:p-5"><StoreUtmifyManager key={selectedStoreId} storeId={selectedStoreId} productImages={storeData?.store.id===selectedStoreId?Object.fromEntries(products.flatMap(product=>product.image?[[product.id,product.image]]:[])):{}}/></div>:pageId==="tracking-integrations"?<TrackingIntegrationsPanel key={selectedStoreId} storeId={selectedStoreId}/>:pageId==="whatsapp-pix"?<div className="mx-auto w-full max-w-[860px] p-4"><StoreWhatsappRecovery key={selectedStoreId} storeId={selectedStoreId}/></div>:<StorePaymentsManager key={selectedStoreId} storeId={selectedStoreId} central/>):<div className="grid h-full place-items-center"><Loader2 className="animate-spin"/></div>}</main>:<>
   <main className={`${mobilePanel==='preview'?'flex':'hidden'} min-w-0 flex-1 flex-col bg-surface lg:flex`}>
    <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-4 text-[11px] text-muted-foreground"><span>{collectionsView?'Coleções':page.label}</span><span className="flex items-center gap-1"><LockKeyhole size={11}/>Prévia privada</span></div>
    {collectionsView?<div className="flex min-h-0 flex-1 overflow-hidden"><CollectionsManager key={storeId} storeId={storeId} home={draft.home??{}} setHome={setHome} products={products} uploadImage={uploadImage}/></div>:<div className="flex min-h-0 flex-1 justify-center overflow-hidden p-3 lg:p-5">
     {isLoading||!draft?<div className="grid flex-1 place-items-center"><Loader2 className="animate-spin text-muted-foreground"/></div>:<iframe ref={frame} src="/theme-preview" title="Pré-visualização da loja" onLoad={()=>setFrameReady(true)} className={`h-full min-h-0 border border-border bg-card ${device==='mobile'?'w-[390px] max-w-full rounded-lg':'w-full rounded-md'}`}/>}
    </div>}
    <div className="flex h-8 shrink-0 items-center justify-center text-[10px] text-muted-foreground">{savedAt?`Rascunho salvo neste navegador às ${new Date(savedAt).toLocaleTimeString('pt-BR')}`:'Loja publicada preservada'}</div>
   </main>
   {!collectionsView&&<aside className={`${mobilePanel==='properties'?'flex':'hidden'} w-full shrink-0 flex-col border-l border-border bg-card lg:flex lg:w-[288px] xl:w-[304px]`}>
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4"><h2 className="text-xs font-semibold">{themeSettings?'Configurações do tema':'Propriedades'}</h2><Settings2 size={14} className="text-muted-foreground"/></div>
    <div className="flex-1 overflow-y-auto p-4">
     {!draft?null:
      sectionId==='add'&&!themeSettings&&pageId==='home'?<HomeSectionPicker home={draft.home??{}} setHome={setHome} onSelect={selectCustom}/>:!themeSettings&&customSection?<HomeSectionProperties key={customSection.id} section={customSection} home={draft.home??{}} setHome={setHome} cardId={selectedCard} onCard={setSelectedCard} onSelect={selectCustom} device={device} setDevice={setDevice} storeSlug={draft.slug} onManage={manageCollections} products={products} reviewProducts={overview?.products??[]} upload={uploadImage}/>:sectionId==='add'&&!themeSettings&&pageId==='product'?<div className="space-y-3"><PanelTitle title="Adicionar seção" hint="Seções opcionais da página de produto."/><div className="rounded-md border border-border p-3"><p className="text-xs font-semibold">Informações e Garantias</p><p className="mt-1 text-[11px] text-muted-foreground">Cartões com ícone e abas expansíveis (descrição, devolução, garantia…).</p>{draft.home?.product_info?.added?<p className="mt-3 text-[11px] text-muted-foreground">Já está nesta página.</p>:<Button size="sm" className="mt-3" onClick={()=>{setHome({product_info:createProductInfo()});setSectionId('product-info');}}><Plus size={14}/>Adicionar</Button>}</div><div className="rounded-md border border-border p-3"><p className="text-xs font-semibold">Localizar Assistência Técnica</p><p className="mt-1 text-[11px] text-muted-foreground">O mesmo modelo da Página inicial: busca por CEP, rede autorizada e abertura de chamados. Configurações editáveis nesta página.</p>{draft.home?.product_locator?.added?<p className="mt-3 text-[11px] text-muted-foreground">Já está nesta página.</p>:<Button size="sm" className="mt-3" onClick={()=>{setHome({product_locator:createProductLocator(draft.home?.sections?.find(s=>s.type==='service-locator'&&s.enabled&&homeSectionVisible(draft.home!,s.id)))});setSectionId('product-locator');}}><Plus size={14}/>Adicionar</Button>}</div></div>:sectionId==='add'&&!themeSettings?<div className="space-y-3"><PanelTitle title="Seções disponíveis" hint="Somente blocos compatíveis com a página atual."/><p className="text-xs text-muted-foreground">Cabeçalho e rodapé são obrigatórios. Adicione seções na Página inicial.</p></div>:
      !themeSettings&&currentSection?.panel==='product-payment-options'?<ProductPaymentOptionsProperties home={draft.home??{}} setHome={setHome}/>:!themeSettings&&currentSection?.panel==='product-variants'?<ProductVariantsProperties key={productSlug} home={draft.home??{}} setHome={setHome} groups={(products.find(p=>p.slug===productSlug)?.variants??[]) as import('@/lib/product-types').VariantGroup[]} device={device}/>:!themeSettings&&currentSection?.panel==='new-checkout'?<NewCheckoutProperties key={currentSection.id} sectionId={currentSection.id} home={draft.home??{}} setHome={setHome} storeId={storeId} store={{...draft,pages:availablePages} as unknown as StoreSettings} products={products as never} uploadImage={uploadImage}/>:!themeSettings&&currentSection?.panel==='cart-drawer'?<CartDrawerProperties home={draft.home??{}} setHome={setHome}/>:!themeSettings&&currentSection?.panel==='product-gallery'?<ProductGalleryProperties home={draft.home??{}} setHome={setHome} product={(()=>{const p=products.find(p=>p.slug===productSlug) as {id?:string;name?:string;title?:string}|undefined;return p?.id?{id:p.id,name:p.title||p.name||''}:undefined;})()}/>:!themeSettings&&currentSection?.panel==='product-title'?<ProductTitleProperties home={draft.home??{}} setHome={setHome} productTitle={products.find(p=>p.slug===productSlug)?.title??''}/>:!themeSettings&&currentSection?.panel==='product-reviews'?<ProductReviewsProperties home={draft.home??{}} setHome={setHome} product={(()=>{const p=products.find(p=>p.slug===productSlug) as {id?:string;name?:string;title?:string}|undefined;return p?.id?{id:p.id,name:p.title||p.name||''}:undefined;})()} onEditRating={()=>setSectionId('rating')}/>:!themeSettings&&currentSection?.panel==='product-rating'?<ProductRatingProperties home={draft.home??{}} setHome={setHome}/>:!themeSettings&&currentSection?.panel==='product-locator'?<StandardLocatorPanel home={draft.home??{}} setHome={setHome} onDeleted={()=>setSectionId('price')}/>:!themeSettings&&currentSection?.panel==='product-info'?(draft.home?.product_info?.added?<ProductInfoProperties home={draft.home??{}} setHome={setHome} policies={draft.policies} onDeleted={()=>setSectionId('price')}/>:<p className="text-xs text-muted-foreground">Esta seção não está na página. Use “Adicionar seção” para incluí-la.</p>):!themeSettings&&currentSection?.panel==='product-purchase'?<ProductPurchaseProperties home={draft.home??{}} setHome={setHome} productTitle={products.find(p=>p.slug===productSlug)?.title??''} stockInfo={(()=>{const p=products.find(p=>p.slug===productSlug) as {stock?:number;catalog?:{stock_tracked?:boolean}}|undefined;return p?{tracked:p.catalog?.stock_tracked===true,stock:Number(p.stock??0)}:undefined;})()}/>:!themeSettings&&currentSection?.panel==='readonly'?<div className="space-y-4"><PanelTitle title={currentSection.label} hint="Seção existente da página selecionada."/><div className="flex gap-2 rounded-md border border-border p-3 text-xs text-muted-foreground"><LockKeyhole className="shrink-0" size={15}/><p>Este bloco usa dados do produto ou regras de compra. Sua estrutura está protegida neste editor.</p></div><Button variant="outline" size="sm" onClick={()=>{setPageId('catalog-products');setThemeSettings(false);setMobilePanel('preview');}}>Abrir produtos</Button></div>:
      <SectionPanel section={themeSettings?'colors':currentSection?.panel==='readonly'?'product':(currentSection?.panel as Section|undefined)??'header'} draft={{...draft,pages:availablePages} as StoreDraft} set={set} setCheckout={setCheckout} setHeader={setHeader} setHome={setHome} uploadImage={uploadImage} products={products}/>}
    </div>
   </aside>}
   </>}
  </div>
 </div>;
}

function SectionPanel({
  section,
  draft,
  set,
  setCheckout,
  setHeader,
  setHome,
  uploadImage,
  products,
}: {
  products: EditorProduct[];
  section: Section;
  draft: StoreDraft;
  set: <K extends keyof StoreDraft>(key: K, value: StoreDraft[K]) => void;
  setCheckout: (patch: Record<string, unknown>) => void;
  setHeader: (patch: Record<string, unknown>) => void;
  setHome: (patch: Partial<HomeSettings>) => void;
  uploadImage: (apply: (url: string) => void, file?: File, favicon?: boolean) => Promise<void>;
}) {
  const headerModel = draft.header?.model ?? "default";
  const premium = draft.header?.premium ?? {};
  const premiumConfig = premiumHeaderConfig(draft.header, draft.id);
  const setPremium = (patch: Record<string, unknown>) => setHeader({ premium: { ...premium, ...patch } });
  return (
    <div className="space-y-4">
      {section === "header" && (
        <>
          <PanelTitle title="Cabeçalho" hint="Nome, logo e modelo do cabeçalho da loja." />

          <HeaderModelPicker store={draft} onSelect={(model) => setHeader({ model })} />

          <TickerProperties value={draft.header?.ticker} change={(ticker) => setHeader({ ticker })} />

          {(() => { const gl = prepareHeaderGradientLine(draft.header?.gradient_line, draft.id); return <HeaderGradientProperties value={gl} onChange={patch => setHeader({ gradient_line: { ...gl, ...patch } })} />; })()}

          <Field label="Nome da loja" value={draft.name} onChange={(v) => set("name", v)} />
          <ImageField label="Logo do cabeçalho" url={draft.logo_url} onUpload={(f) => void uploadImage((url) => set("logo_url", url), f)} onRemove={() => set("logo_url", null)} />
          <div className="space-y-4">
            <div className="space-y-1 text-[11px] text-muted-foreground">
              <p className="font-semibold text-foreground">Logo horizontal compacta</p>
              <p>Tamanho recomendado: {HEADER_LOGO_FORMAT.width} × {HEADER_LOGO_FORMAT.height} px</p>
              <p>Também aceita 600 × 108 e 900 × 162 px, mantendo a mesma proporção.</p>
            </div>
            {(["mobile", "desktop"] as const).map((device) => {
              const key = device === "mobile" ? "logo_width_mobile" : "logo_width_desktop";
              const value = draft.header?.[key];
              const label = `Tamanho da logo no ${device}`;
              return <div key={device} className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]"><span className="font-semibold">{label}</span><span className="text-muted-foreground">{value === undefined ? "Atual" : `${value} px`}</span></div>
                <Slider aria-label={label} min={HEADER_LOGO_LIMITS[device].min} max={HEADER_LOGO_LIMITS[device].max} step={1} value={[value ?? (device === "mobile" ? 150 : 180)]} onValueChange={([width]) => { if (width !== undefined) setHeader({ [key]: width }); }} />
              </div>;
            })}
          </div>

          <FaviconField key={draft.id} url={draft.favicon_url} storeName={draft.name} onUpload={file => uploadImage(url => set("favicon_url", url), file, true)} onRemove={() => set("favicon_url", null)} />

          {headerModel === "default" && (
            <>
              <Field label="Descrição curta" value={draft.tagline ?? ""} onChange={(v) => set("tagline", v || null)} />
              <ImageField label="Avatar (círculo ao lado do nome)" url={draft.avatar_url} onUpload={(f) => void uploadImage((url) => set("avatar_url", url), f)} onRemove={() => set("avatar_url", null)} />
            </>
          )}

          {headerModel === "ourplace" && (
            <>
              <p className="rounded-lg bg-surface px-3 py-2 text-[11px] font-semibold text-muted-foreground">Barra superior de anúncio</p>
              <Toggle
                label={draft.header?.announcement_enabled !== false ? "Barra de anúncio: ativada" : "Barra de anúncio: desativada"}
                checked={draft.header?.announcement_enabled !== false}
                onChange={(v) => setHeader({ announcement_enabled: v })}
              />
              <div className="space-y-2">
                <span className="block text-[11px] font-semibold text-muted-foreground">Mensagens promocionais (giram com as setas)</span>
                {(draft.header?.announcements?.length ? draft.header.announcements : ["Frete grátis para todo o Brasil"]).map((message, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      value={message}
                      onChange={(e) => {
                        const list = [...(draft.header?.announcements?.length ? draft.header.announcements : ["Frete grátis para todo o Brasil"])];
                        list[index] = e.target.value;
                        setHeader({ announcements: list });
                      }}
                      className="w-full rounded-lg border border-input bg-card px-3 py-2 text-[12.5px] outline-none focus:border-primary"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const list = (draft.header?.announcements ?? []).filter((_, i) => i !== index);
                        setHeader({ announcements: list });
                      }}
                    >
                      Remover
                    </Button>
                  </div>
                ))}
                {(draft.header?.announcements?.length ?? 1) < 10 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setHeader({ announcements: [...(draft.header?.announcements?.length ? draft.header.announcements : ["Frete grátis para todo o Brasil"]), ""] })}
                  >
                    + Adicionar mensagem
                  </Button>
                )}
              </div>
              <ColorField label="Cor de fundo da barra superior" value={draft.header?.topbar_bg || "#34312e"} onChange={(v) => setHeader({ topbar_bg: v })} />
              <ColorField label="Cor do texto da barra superior" value={draft.header?.topbar_text_color || "#ffffff"} onChange={(v) => setHeader({ topbar_text_color: v })} />
              <NumberField label="Altura da barra superior (px)" min={24} max={80} value={draft.header?.topbar_height ?? 40} onChange={(v) => setHeader({ topbar_height: v })} />

              <p className="rounded-lg bg-surface px-3 py-2 text-[11px] font-semibold text-muted-foreground">Cabeçalho principal</p>
              <ColorField label="Cor de fundo do cabeçalho" value={draft.header?.header_bg || "#faf9f6"} onChange={(v) => setHeader({ header_bg: v })} />
              <ColorField label="Cor dos ícones" value={draft.header?.icon_color || "#34312e"} onChange={(v) => setHeader({ icon_color: v })} />
              <NumberField label="Altura do cabeçalho (px)" min={44} max={120} value={draft.header?.header_height ?? 54} onChange={(v) => setHeader({ header_height: v })} />
              <Toggle label="Exibir ícone de busca" checked={draft.header?.show_search !== false} onChange={(v) => setHeader({ show_search: v })} />
              <Toggle label="Exibir ícone da sacola" checked={draft.header?.show_cart !== false} onChange={(v) => setHeader({ show_cart: v })} />
              <Toggle label="Exibir menu hambúrguer" checked={draft.header?.show_menu !== false} onChange={(v) => setHeader({ show_menu: v })} />
            </>
          )}
          {headerModel === "premium" && <>
            <div className="space-y-2"><span className="text-[11px] font-semibold">Acabamento do cabeçalho</span>
              <Select value={premiumConfig.surface} onValueChange={v => setPremium({ surface: v })}><SelectTrigger aria-label="Acabamento do cabeçalho"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="luminous">Brilho dos ícones da home</SelectItem><SelectItem value="glass">Vidro translúcido</SelectItem><SelectItem value="classic">Clássico</SelectItem></SelectContent></Select>
              <p className="text-[11px] text-muted-foreground">O brilho da home usa fundo creme e o mesmo reflexo animado dos ícones. Os acabamentos de brilho e vidro têm busca fina com botão alongado, ocupando toda a largura da página.</p>
            </div>
            <ColorField label={premiumConfig.surface === 'luminous' ? 'Cor de destaque do fundo' : 'Cor de fundo do cabeçalho'} value={premium.background || "#652541"} onChange={v => setPremium({ background: v })} />
            <ColorField label="Cor dos ícones do topo" value={premiumConfig.surface === 'luminous' ? premiumConfig.icon_color : premium.icon_color || "#ffffff"} onChange={v => setPremium(premiumConfig.surface === 'luminous' ? { luminous_icon_color: v } : { icon_color: v })} />
            {premiumConfig.surface === 'luminous' && <Toggle label="Adaptar a logo ao fundo claro" checked={premium.luminous_tint_logo !== false} onChange={v => setPremium({ luminous_tint_logo: v })} />}
            <div className="space-y-2"><span className="text-[11px] font-semibold">Posição da logo</span>
              <Select value={premium.logo_position ?? "left"} onValueChange={v => setPremium({ logo_position: v })}><SelectTrigger aria-label="Posição da logo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="left">À esquerda</SelectItem><SelectItem value="center">Centralizada</SelectItem></SelectContent></Select>
            </div>
            <NumberField label="Altura da linha superior (px)" min={56} max={100} value={premium.row_height ?? 76} onChange={v => setPremium({ row_height: v })} />
            <div className="space-y-2"><span className="text-[11px] font-semibold">Organização no desktop</span>
              <Select value={premiumConfig.desktop_layout} onValueChange={v => setPremium({ desktop_layout: v })}><SelectTrigger aria-label="Organização no desktop"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="reference">Logo central e links abaixo</SelectItem><SelectItem value="stacked">Busca abaixo da logo</SelectItem></SelectContent></Select>
              <p className="text-[11px] text-muted-foreground">Os links abaixo da logo usam os mesmos itens de Coleções e Políticas configurados neste cabeçalho.</p>
            </div>
            <Toggle label="Exibir ícone de rastreamento" checked={premium.show_tracking !== false} onChange={v => setPremium({ show_tracking: v })} />
            <Toggle label="Exibir ícone de perfil" checked={premium.show_account !== false} onChange={v => setPremium({ show_account: v })} />
            <Toggle label="Exibir carrinho" checked={premium.show_cart !== false} onChange={v => setPremium({ show_cart: v })} />
            <ColorField label="Cor do ícone do carrinho" value={premiumConfig.surface === 'luminous' ? premiumConfig.cart_color : premium.cart_color || premium.icon_color || "#ffffff"} onChange={v => setPremium(premiumConfig.surface === 'luminous' ? { luminous_cart_color: v } : { cart_color: v })} />
            <Toggle label="Exibir barra de pesquisa" checked={premium.show_search !== false} onChange={v => setPremium({ show_search: v })} />
            <Field label="Texto da busca" value={premium.search_placeholder ?? "Encontre o eletro perfeito!"} onChange={v => setPremium({ search_placeholder: v.slice(0, 80) })} />
            <ColorField label="Cor do campo de busca" value={premium.search_bg || "#ffffff"} onChange={v => setPremium({ search_bg: v })} />
            <ColorField label="Cor do botão da busca" value={premium.search_button_bg || "#ffac27"} onChange={v => setPremium({ search_button_bg: v })} />
            <ColorField label="Cor do ícone de busca" value={premium.search_icon_color || "#ffffff"} onChange={v => setPremium({ search_icon_color: v })} />
            <div className="space-y-2"><span className="text-[11px] font-semibold">Ícone à esquerda da busca</span>
              <Select value={premium.search_leading_icon ?? "sparkles"} onValueChange={v => setPremium({ search_leading_icon: v })}><SelectTrigger aria-label="Ícone à esquerda da busca"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem ícone</SelectItem>{Object.entries(COLLECTION_ICONS).map(([key, { label, Icon }]) => <SelectItem key={key} value={key}><span className="flex items-center gap-2"><Icon size={16} />{label}</span></SelectItem>)}</SelectContent></Select>
            </div>
          </>}
          <DrawerEditor
            store={draft as unknown as StoreSettings}
            onChange={(patch) => setHeader({ drawer: { ...(draft.header?.drawer ?? {}), ...patch } })}
            onUploadLogo={(f?: File) => void uploadImage((url) => setHeader({ drawer: { ...(draft.header?.drawer ?? {}), logo_url: url } }), f)}
          />
        </>
      )}

      {section === "banner" && (
        <>
          <PanelTitle title="Banner e capa" hint="Imagens de destaque da página inicial da loja." />
          <ImageField label="Banner principal" url={draft.banner_url} onUpload={(f) => void uploadImage((url) => set("banner_url", url), f)} onRemove={() => set("banner_url", null)} />
          <Field label="Link do banner (opcional)" value={draft.banner_link ?? ""} onChange={(v) => set("banner_link", v || null)} />
          <ImageField label="Capa da loja" url={draft.cover_url} onUpload={(f) => void uploadImage((url) => set("cover_url", url), f)} onRemove={() => set("cover_url", null)} />
        </>
      )}

      {section.startsWith("home-") && <HomePanel section={section} draft={draft} setHome={setHome} uploadImage={uploadImage} products={products} />}

      {section === "tracking" && (
        <>
          <PanelTitle title="Página de rastreamento" hint="Textos da página pública em que o cliente acompanha o pedido." />
          <Field label="Título" value={draft.tracking_page?.title ?? ""} onChange={(v) => set("tracking_page", { ...draft.tracking_page, title: v || undefined })} />
          <Field label="Descrição" value={draft.tracking_page?.subtitle ?? ""} onChange={(v) => set("tracking_page", { ...draft.tracking_page, subtitle: v || undefined })} />
          <Field label="Rótulo do campo" value={draft.tracking_page?.input_label ?? ""} onChange={(v) => set("tracking_page", { ...draft.tracking_page, input_label: v || undefined })} />
          <Field label="Texto de exemplo do campo" value={draft.tracking_page?.input_placeholder ?? ""} onChange={(v) => set("tracking_page", { ...draft.tracking_page, input_placeholder: v || undefined })} />
          <Field label="Texto do botão" value={draft.tracking_page?.button_label ?? ""} onChange={(v) => set("tracking_page", { ...draft.tracking_page, button_label: v || undefined })} />
          <Field label="Aviso de segurança" value={draft.tracking_page?.security_note ?? ""} onChange={(v) => set("tracking_page", { ...draft.tracking_page, security_note: v || undefined })} />
          <p className="rounded-lg bg-surface px-3 py-2 text-[11px] text-muted-foreground">Campos vazios usam os textos padrão. A cor do botão acompanha a cor principal da loja.</p>
        </>
      )}

      {section === "colors" && (
        <>
          <PanelTitle title="Cores e botões" hint="Cor principal usada nos botões de compra e no checkout." />
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Cor principal</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.checkout?.primary_color || "#fe2c55"}
                onChange={(e) => setCheckout({ primary_color: e.target.value })}
                className="h-10 w-14 rounded border border-input"
              />
              <HexColorInput label="Cor principal" value={draft.checkout?.primary_color || ""} onChange={(v) => setCheckout({ primary_color: v })} allowEmpty placeholder="Padrão" className="h-10" />
              <Button type="button" size="sm" variant="ghost" onClick={() => setCheckout({ primary_color: "" })}>Usar padrão</Button>
            </div>
          </label>
          <ImageField label="Logo do checkout" url={draft.checkout?.logo_url ?? null} onUpload={(f) => void uploadImage((url) => setCheckout({ logo_url: url }), f)} onRemove={() => setCheckout({ logo_url: null })} />
        </>
      )}

      {section === "footer" && (
        <FooterProperties draft={draft as unknown as StoreSettings} setHome={setHome} upload={uploadImage} />
      )}

      {section === "product" && (
        <>
          <PanelTitle title="Página do produto" hint="Opções visuais das páginas de produto." />
          <Toggle
            label="Cabeçalho estilo mobile nas páginas de produto"
            checked={draft.checkout?.mobile_header_enabled === true}
            onChange={(v) => setCheckout({ mobile_header_enabled: v })}
          />
          <p className="text-[11.5px] text-muted-foreground">
            Mais opções da página do produto (termos, pop-ups, cronômetro e ofertas) estão em{" "}
            <strong>Lojas → Editar</strong>.
          </p>
        </>
      )}


    </div>
  );
}

type EditorProduct = { id: string; slug: string; title: string; image?: string | null };
function HomePanel({ section, draft, setHome, uploadImage, products }: { products: EditorProduct[]; section: Section; draft: StoreDraft; setHome: (patch: Partial<HomeSettings>) => void; uploadImage: (apply: (url: string) => void, file?: File) => Promise<void> }) {
  const home = { ...DEFAULT_HOME, ...draft.home };
  const banners = home.banners ?? (draft.banner_url ? [{ image: draft.banner_url, link: draft.banner_link ?? undefined }] : []);
  if (section === "home-banner") return (
    <>
      <PanelTitle title="Banner principal" hint="Imagens grandes do topo da página inicial. Com mais de uma, elas giram sozinhas." />
      <HomeBannerLayoutProperties home={home} setHome={setHome} />
      {banners.map((b, i) => (
        <div key={i} className="space-y-3 border-b border-border py-4">
          <h4 className="text-xs font-semibold">Banner {i + 1}</h4>
          {(["desktop", "mobile"] as const).map(device => {
            const key = device === "desktop" ? "desktop_image" : "mobile_image";
            const url = device === "desktop" ? (b.desktop_image === undefined ? b.image : b.desktop_image) : b.mobile_image;
            return <ImageField key={device} bannerDevice={device} label={`Banner para ${device === "desktop" ? "Desktop" : "Mobile"}`} url={url ?? null}
              onUpload={(f) => void uploadImage((url) => setHome({ banners: banners.map((x, j) => j === i ? { ...x, [key]: url } : x) }), f)}
              onRemove={() => setHome({ banners: banners.map((x, j) => j === i ? { ...x, [key]: null } : x) })} />;
          })}
          <Field label="Link ao clicar (opcional)" value={b.link ?? ""} onChange={(v) => setHome({ banners: banners.map((x, j) => j === i ? { ...x, link: v || undefined } : x) })} />
          <Button variant="ghost" size="sm" onClick={() => { if(confirm("Remover este banner e suas duas versões do rascunho?")) setHome({ banners: banners.filter((_, j) => j !== i) }); }}><Trash2 size={14}/>Remover banner</Button>
        </div>
      ))}
      {banners.length < 8 && <Button variant="outline" size="sm" onClick={() => setHome({ banners: [...banners, { image: "", desktop_image: null, mobile_image: null }] })}><Plus size={14}/>Adicionar banner</Button>}
    </>
  );
  if (section === "home-marquee") return (
    <>
      <PanelTitle title="Texto rolante" hint="Faixa com mensagens que passam abaixo do banner." />
      <HomeMarqueeProperties home={home} setHome={setHome} />
    </>
  );
  if (section === "home-collection") return <CollectionsPanel home={home} setHome={setHome} />;
  return (
    <>
      <PanelTitle title="Destaques informativos" hint="Selos de confiança exibidos antes do rodapé." />
      <Toggle label="Exibir destaques" checked={home.benefits_enabled} onChange={(v) => setHome({ benefits_enabled: v })} />
      {home.benefits.map((b, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border p-3">
          <Field label={`Título ${i + 1}`} value={b.title} onChange={(v) => setHome({ benefits: home.benefits.map((x, j) => j === i ? { ...x, title: v } : x) })} />
          <Field label="Texto" value={b.text} onChange={(v) => setHome({ benefits: home.benefits.map((x, j) => j === i ? { ...x, text: v } : x) })} />
          <Button type="button" size="sm" variant="ghost" onClick={() => setHome({ benefits: home.benefits.filter((_, j) => j !== i) })}><Trash2 size={14} />Remover</Button>
        </div>
      ))}
      {home.benefits.length < 6 && <Button type="button" size="sm" variant="outline" onClick={() => setHome({ benefits: [...home.benefits, { title: "Novo destaque", text: "Descrição" }] })}><Plus size={14} />Adicionar destaque</Button>}
    </>
  );
}

function PanelTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h3 className="text-[13px] font-extrabold">{title}</h3>
      <p className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</p>
    </div>
  );
}

/** Painel administrativo: integrações de rastreamento encontradas na loja. */
/** Central de Integrações: pesquisa global + cartões que abrem os módulos existentes. */
function IntegrationsCentral({ onOpen }: { onOpen: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const cards = INTEGRATION_CARDS.filter((c) => !q || c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.keywords.includes(q));
  return (
    <div className="mx-auto w-full max-w-[760px] p-4 sm:p-6">
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2.5">
          <Plug size={18} className="text-muted-foreground" />
          <div>
            <h2 className="text-sm font-semibold">Integrações</h2>
            <p className="text-xs text-muted-foreground">Gerencie suas conexões e automações</p>
          </div>
        </div>
        <div className="relative mt-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar integrações..." aria-label="Pesquisar integrações" className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-xs outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="mt-4 divide-y divide-border rounded-lg border border-border">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <button key={c.id} type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/60">
                <Icon size={17} className="shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{c.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{c.desc}</span>
                </span>
                <ChevronRight size={15} className="shrink-0 text-muted-foreground" />
              </button>
            );
          })}
          {cards.length === 0 && <p className="px-4 py-6 text-center text-xs text-muted-foreground">Nenhuma integração encontrada para “{query}”.</p>}
        </div>
      </div>
    </div>
  );
}

function TrackingIntegrationsPanel({ storeId }: { storeId: string }) {
  const listFn = useServerFn(listTrackingIntegrations);
  const { data, isLoading } = useQuery({ queryKey: ["tracking-integrations", storeId], queryFn: () => listFn({ data: { store_id: storeId } }) });
  if (isLoading) return <div className="grid h-full place-items-center"><Loader2 className="animate-spin" /></div>;
  const providers = data?.ok ? data.providers : [];
  return (
    <div className="mx-auto w-full max-w-2xl p-4 lg:p-8">
      <h2 className="flex items-center gap-2 text-base font-semibold text-foreground"><Truck size={18} /> Integrações de rastreamento</h2>
      <p className="mt-1 text-xs text-muted-foreground">Ferramentas responsáveis pelo envio e pelo acompanhamento das entregas desta loja.</p>
      <div className="mt-4 space-y-3">
        {providers.map((p) => (
          <div key={p.provider} className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
            <div>
              <p className="text-sm font-semibold capitalize text-foreground">{p.provider}</p>
              <p className="text-[11px] text-muted-foreground">{p.shipments} envio(s) registrado(s){p.last_update ? ` · última atualização ${new Date(p.last_update).toLocaleString("pt-BR")}` : ""}</p>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">Disponível</span>
          </div>
        ))}
        {providers.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            Nenhum envio registrado ainda. A integração de entregas (Magnus) já está preparada e aparecerá aqui assim que o primeiro pedido for enviado.
          </div>
        )}
        <div className="rounded-xl border border-dashed border-border p-4 text-center">
          <p className="text-xs font-semibold text-foreground">Adicionar integração</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Novas transportadoras e plataformas de rastreamento poderão ser conectadas aqui usando a API oficial e as credenciais apropriadas.</p>
        </div>
      </div>
    </div>
  );
}

function DrawerEditor({ store, onChange, onUploadLogo }: { store: StoreSettings; onChange: (patch: MenuDrawerSettings) => void; onUploadLogo: (file?: File) => void }) {
  const d = defaultDrawer(store);
  const linkList = (key: "tab1_links" | "tab2_links", title: string) => {
    const links = d[key];
    const update = (next: MenuDrawerLink[]) => onChange({ [key]: next });
    const edit = (i: number, patch: Partial<MenuDrawerLink>) => update(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    const move = (i: number, dir: -1 | 1) => { const j = i + dir; if (j < 0 || j >= links.length) return; const n = [...links]; const t = n[i]!; n[i] = n[j]!; n[j] = t; update(n); };
    return (
      <div className="space-y-2">
        <span className="block text-[11px] font-semibold text-muted-foreground">{title}</span>
        {links.map((l, i) => (
          <div key={i} className={`space-y-1.5 rounded-lg border border-border p-2 ${l.hidden ? "opacity-60" : ""}`}>
            <input aria-label="Nome do item" value={l.label} onChange={(e) => edit(i, { label: e.target.value })} placeholder="Nome" className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-[12px]" />
            <HeaderMenuDestination link={l} pages={store.pages} collections={store.home?.collections} onChange={patch => edit(i, patch)} />
            <div className="flex items-center gap-1">
              <select aria-label="Ícone" value={l.icon ?? "none"} onChange={(e) => edit(i, { icon: e.target.value as MenuDrawerIcon })} className="h-7 flex-1 rounded-md border border-input bg-card px-1 text-[11px]">
                {DRAWER_ICONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Subir" onClick={() => move(i, -1)}>↑</Button>
              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Descer" onClick={() => move(i, 1)}>↓</Button>
              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={l.hidden ? "Mostrar" : "Ocultar"} onClick={() => edit(i, { hidden: !l.hidden })}>{l.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</Button>
              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Remover" onClick={() => update(links.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
            </div>
          </div>
        ))}
        {links.length < 30 && <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => update([...links, { label: "Novo item", href: "/", icon: "none" }])}><Plus size={14} />Adicionar item</Button>}
      </div>
    );
  };
  return (
    <>
      <p className="rounded-lg bg-surface px-3 py-2 text-[11px] font-semibold text-muted-foreground">Links do cabeçalho e menu lateral</p>
      <ImageField label="Logo do menu (opcional — usa a logo da loja)" url={d.logo_url} onUpload={onUploadLogo} onRemove={() => onChange({ logo_url: null })} />
      <Toggle label="Exibir barra de pesquisa" checked={d.search_enabled} onChange={(v) => onChange({ search_enabled: v })} />
      {d.search_enabled && <>
        <Field label="Texto da pesquisa" value={d.search_placeholder} onChange={(v) => onChange({ search_placeholder: v })} />
        <Toggle label="Exibir lupa" checked={d.search_icon} onChange={(v) => onChange({ search_icon: v })} />
        <ColorField label="Fundo da pesquisa" value={d.search_bg} onChange={(v) => onChange({ search_bg: v })} />
        <ColorField label="Borda da pesquisa" value={d.search_border} onChange={(v) => onChange({ search_border: v })} />
        <ColorField label="Texto da pesquisa" value={d.search_text} onChange={(v) => onChange({ search_text: v })} />
      </>}
      <Field label="Nome da aba 1" value={d.tab1_label} onChange={(v) => onChange({ tab1_label: v })} />
      <Field label="Nome da aba 2" value={d.tab2_label} onChange={(v) => onChange({ tab2_label: v })} />
      <label className="block">
        <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Aba que abre primeiro</span>
        <select value={d.default_tab} onChange={(e) => onChange({ default_tab: e.target.value === "2" ? 2 : 1 })} className="w-full rounded-lg border border-input bg-card px-3 py-2.5 text-[13px]">
          <option value="1">{d.tab1_label}</option><option value="2">{d.tab2_label}</option>
        </select>
      </label>
      {linkList("tab1_links", `Links — ${d.tab1_label}`)}
      {linkList("tab2_links", `Links — ${d.tab2_label}`)}
      <Toggle label="Exibir ícones nos itens" checked={d.icons_enabled} onChange={(v) => onChange({ icons_enabled: v })} />
      <ColorField label="Fundo do menu" value={d.bg} onChange={(v) => onChange({ bg: v })} />
      <ColorField label="Cor do texto" value={d.text} onChange={(v) => onChange({ text: v })} />
      <ColorField label="Cor da aba ativa" value={d.active} onChange={(v) => onChange({ active: v })} />
      <ColorField label="Cor das linhas divisórias" value={d.divider} onChange={(v) => onChange({ divider: v })} />
      <NumberField label="Espaçamento dos itens (px)" min={8} max={32} value={d.item_spacing} onChange={(v) => onChange({ item_spacing: v })} />
    </>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-input bg-card px-3 py-2.5 text-[13px] outline-none focus:border-primary" />
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-14 rounded border border-input" />
        <HexColorInput label={label} value={value} onChange={onChange} className="h-10" />
      </div>
    </label>
  );
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.round(next))));
        }}
        className="w-full rounded-lg border border-input bg-card px-3 py-2.5 text-[13px] outline-none focus:border-primary"
      />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-[11.5px] font-semibold">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function BannerGuidance({ device }: { device: Device }) {
  const format = BANNER_FORMATS[device];
  return <div className="space-y-1 text-[11px] text-muted-foreground">
    <p>Tamanho recomendado: {format.width} × {format.height} px</p>
    <p>Proporção: {device === "desktop" ? "40:11" : "353:461"}</p>
    <p>{device === "desktop" ? "Formato horizontal panorâmico" : "Formato vertical"}</p>
    <p>{device === "desktop" ? "Formato panorâmico recomendado: 1920 × 576 px (ocupa toda a largura, mais baixo)." : "Também aceita 706 × 922 px."}</p>
  </div>;
}

function ImageField({ label, url, onUpload, onRemove, dark, bannerDevice }: { label: string; url: string | null; dark?: boolean; bannerDevice?: Device; onUpload: (file?: File) => void; onRemove: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [dimensions, setDimensions] = useState<{ url: string; width: number; height: number } | null>(null);
  const outsideFormat = bannerDevice && dimensions?.url === url && !matchesBannerFormat(dimensions.width, dimensions.height, BANNER_FORMATS[bannerDevice]) && !(bannerDevice === "desktop" && matchesBannerFormat(dimensions.width, dimensions.height, { width: 1920, height: 576 }));
  const aspect = bannerDevice ? BANNER_FORMATS[bannerDevice].previewClass : "aspect-[2/1]";
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      {url ? (
        <img src={url} alt={label} onLoad={(e) => { if (bannerDevice) setDimensions({ url, width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight }); }} className={`mt-2 ${aspect} w-full rounded-lg object-contain p-2 ${dark ? "bg-footer" : "bg-surface"}`} />
      ) : (
        <div className={`mt-2 grid ${aspect} place-items-center rounded-lg bg-surface text-[11px] text-muted-foreground`}>Sem imagem</div>
      )}
      {bannerDevice && <div className="mt-2"><BannerGuidance device={bannerDevice} /></div>}
      {outsideFormat && dimensions && <p role="status" className="mt-2 text-[11px] text-muted-foreground">Imagem de {dimensions.width} × {dimensions.height} px fora da proporção recomendada. Será encaixada sem distorção ou cortes, podendo deixar espaços livres.</p>}
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="outline" size="sm" aria-label={`${url ? "Substituir" : "Enviar imagem"} — ${label}`} onClick={() => input.current?.click()}>
          <ImageIcon size={14} />
          {url ? "Substituir" : "Enviar imagem"}
        </Button>
        <input ref={input} type="file" aria-label={`Imagem — ${label}`} accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
        {url && (
          <Button type="button" size="sm" variant="ghost" aria-label={`Remover — ${label}`} onClick={onRemove}>Remover</Button>
        )}
      </div>
    </div>
  );
}

function CollectionsPanel({ home, setHome }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void }) {
  const look = resolveCollectionList(home.collection_list);
  const clean = look.model === 'clean';
  const cleanPatch = (patch: import('@/lib/collection-list').CollectionListConfig) => setHome({ collection_list: { ...look, ...patch, preset_version: 1 } });
  const collections = home.collections ?? [];
  const visible = collections.filter((c) => c.enabled).length;
  return (
    <>
      <PanelTitle title="Coleções" hint="Crie, edite e organize as coleções na área principal ao lado." />
      <CollectionListAppearance home={home} setHome={setHome} />
      <div className="rounded-lg border border-border bg-surface p-3 text-[11.5px] text-muted-foreground">
        {collections.length === 0
          ? "Nenhuma coleção cadastrada. Use o botão “Criar coleção” na área principal."
          : `${collections.length} ${collections.length === 1 ? "coleção cadastrada" : "coleções cadastradas"} · ${visible} ${visible === 1 ? "visível" : "visíveis"} na loja.`}
      </div>
      <CollectionIconLinks collections={collections} onChange={collections => setHome({ collections })} />
      <div className="space-y-1">
        <p className="text-xs font-semibold">Disposição dos cards</p>
        <div className="grid grid-cols-2 gap-2">
          {([["grid","Cards em grade"],["carousel","Carrossel"]] as const).map(([v,l]) => (
            <Button key={v} type="button" size="sm" variant={(clean ? look.layout : home.collection_cards_layout ?? "grid") === v ? "default" : "outline"} onClick={() => clean ? cleanPatch({ layout: v }) : setHome({ collection_cards_layout: v })}>{l}</Button>
          ))}
        </div>
      </div>
      <ColorField label="Cor dos ícones" value={home.collection_icon_color || DEFAULT_COLLECTION_ICON_COLOR} onChange={(v) => setHome({ collection_icon_color: v })} />
      <label className="block space-y-1 text-xs font-medium">
        <span>{clean ? 'Espaçamento dos itens' : 'Tamanho do quadrado'}: {clean ? look.spacing : home.collection_card_box ?? 100}%</span>
        <input type="range" min={50} max={150} step={5} className="w-full" value={clean ? look.spacing : home.collection_card_box ?? 100} onChange={(e) => clean ? cleanPatch({ spacing: Number(e.target.value) }) : setHome({ collection_card_box: Number(e.target.value) })} />
      </label>
      <label className="block space-y-1 text-xs font-medium">
        <span>{clean ? 'Tamanho dos ícones' : 'Tamanho dos cards'}: {clean ? look.size : home.collection_card_size ?? 100}%</span>
        <input type="range" min={50} max={100} step={5} className="w-full" value={clean ? look.size : home.collection_card_size ?? 100} onChange={(e) => clean ? cleanPatch({ size: Number(e.target.value) }) : setHome({ collection_card_size: Number(e.target.value) })} />
      </label>
      {!clean && <><label className="block space-y-1 text-xs font-medium">
        <span>Linha de borda: {(home.collection_card_border ?? 1) === 0 ? "sem borda" : `${home.collection_card_border ?? 1}px`}</span>
        <input type="range" min={0} max={3} step={1} className="w-full" value={home.collection_card_border ?? 1} onChange={(e) => setHome({ collection_card_border: Number(e.target.value) })} />
      </label>
      <label className="block space-y-1 text-xs font-medium">
        <span>Arredondamento dos cartões: {home.collection_card_radius ?? 16}px (0 = quadrado)</span>
        <input type="range" min={0} max={40} step={1} className="w-full" value={home.collection_card_radius ?? 16} onChange={(e) => setHome({ collection_card_radius: Number(e.target.value) })} />
      </label></>}
    </>
  );
}

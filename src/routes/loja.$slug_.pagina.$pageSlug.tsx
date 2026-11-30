import { createFileRoute, notFound } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getStoreSettings } from '@/lib/store.functions';
import { SnHeader } from '@/components/sn/SnHeader';
import { StoreFooter } from '@/components/store/StoreFooter';
import { StoreTypography } from '@/components/sn/StoreTypography';
import { StorePageContent } from '@/components/store/StorePageContent';
import { SideCartHost } from '@/components/sn/SideCartHost';
import { openSideCart } from '@/lib/cart-drawer';
import { PolicyModel } from '@/components/store/PolicyModel';
import { resolvePolicyPage } from '@/lib/policy-page';
function pageQuery(slug:string,pageSlug:string){return queryOptions({queryKey:['public-store-page',slug,pageSlug],queryFn:async()=>{const store=await getStoreSettings({data:{slug}});const page=store?.pages?.find(p=>p.slug===pageSlug&&p.kind!=='tracking');if(!store||!page)throw notFound();return {store,page};}});}
export const Route=createFileRoute('/loja/$slug_/pagina/$pageSlug')({
  loader:({params,context})=>context.queryClient.ensureQueryData(pageQuery(params.slug,params.pageSlug)),
  head:({loaderData})=>{const title=loaderData?`${loaderData.page.seo_title||loaderData.page.title} | ${loaderData.store.name}`:'Página indisponível | Vitrine Brasil';const description=loaderData?.page.seo_description||loaderData?.page.title||'Página da loja Vitrine Brasil.';return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},...(!loaderData?[{name:'robots',content:'noindex'}]:[])]};},
  component:StoreCustomPage,
});
function StoreCustomPage(){const {slug,pageSlug}=Route.useParams();const {data}=useSuspenseQuery(pageQuery(slug,pageSlug));return <div className="min-h-screen bg-background font-sn-body text-foreground" data-store-typography><StoreTypography typography={data.store.home?.typography} checkout={data.store.home?.new_checkout}/><SnHeader store={data.store} onCart={openSideCart}/>{(()=>{const model=data.page.kind==='policy'?resolvePolicyPage(data.store.home?.policy_page):null;return model?<main><PolicyModel store={data.store} config={model} title={data.page.title}><StorePageContent page={data.page} store={data.store} hideTitle/></PolicyModel></main>:<main className="mx-auto max-w-4xl px-4 py-8"><StorePageContent page={data.page} store={data.store}/></main>;})()}<StoreFooter store={data.store}/><SideCartHost store={data.store} config={data.store.home?.cart_drawer}/></div>;}
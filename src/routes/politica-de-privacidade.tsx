import { createFileRoute, notFound } from "@tanstack/react-router";
import { PolicyPage } from "@/components/store/PolicyPage";
import { getStoreSettings } from "@/lib/store.functions";
export const Route=createFileRoute("/politica-de-privacidade")({
 validateSearch:(search:Record<string,unknown>)=>({loja:typeof search["loja"]==="string"?search["loja"]:undefined}),
 loaderDeps:({search})=>({loja:search.loja}),
 loader:async({deps})=>{const store=await getStoreSettings(deps.loja?{data:{slug:deps.loja}}:undefined);if(!store)throw notFound();return store;},
 head:({loaderData})=>{const page=loaderData?.pages?.find(p=>p.id==='privacy');const title=`${page?.seo_title||page?.title||'Política de Privacidade'} | ${loaderData?.name||'Vitrine Brasil'}`;const description=page?.seo_description||'Política de Privacidade da loja.';return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]};},
 component:()=>{const store=Route.useLoaderData();return <PolicyPage store={store} title="Política de Privacidade" content={store.policies.privacy}/>;}
});

import { notFound } from '@tanstack/react-router';
import { queryOptions } from '@tanstack/react-query';
import { getStoreSettings, listActiveProducts } from './store.functions';
import { storeCollectionPath } from './storefront-urls';

export function publicCollectionQuery(slug:string, collectionSlug:string) {
  return queryOptions({queryKey:['public-collection',slug,collectionSlug],queryFn:async()=>{
    const store=await getStoreSettings({data:{slug,storefrontOnly:true}});
    const collection=store?.home?.collections?.find(c=>c.enabled&&(c.slug||c.id)===collectionSlug);
    if(!store||!collection)throw notFound();
    const products=await listActiveProducts({data:{storeId:store.id}});
    const byId=new Map(products.map(p=>[p.id,p]));
    return {store,collection,products:collection.product_ids.flatMap(id=>{const p=byId.get(id);return p?[p]:[];})};
  }});
}
export function collectionPageHead(loaderData: {store: NonNullable<Awaited<ReturnType<typeof getStoreSettings>>>; collection: import('@/lib/product-types').HomeCollection} | undefined) {
    const title=loaderData?`${loaderData.collection.title} | ${loaderData.store.name}`:'Coleção | Vitrine Brasil';
    const description=loaderData?.collection.description||`Confira os produtos da coleção ${loaderData?.collection.title??''} na ${loaderData?.store.name??'Vitrine Brasil'}.`;
    const image=loaderData?.collection.image;
    return {links:loaderData?[{rel:'canonical',href:storeCollectionPath(loaderData.store.slug,loaderData.collection)}]:[],meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'},...(image?.startsWith('https://')?[{property:'og:image',content:image},{name:'twitter:image',content:image}]:[])]};
}

import { createFileRoute, redirect } from '@tanstack/react-router';
import { PublicCollectionPage } from '@/components/store/CollectionPage';
import { publicCollectionQuery, collectionPageHead } from '@/lib/public-collection';
import { storefrontAliasHref } from '@/lib/storefront-urls';

export const Route=createFileRoute('/loja/$slug_/colecao/$collectionSlug')({
  beforeLoad:({location})=>{const href=storefrontAliasHref(location.href);if(href)throw redirect({href,statusCode:308,replace:true});},
  loader:({params,context})=>context.queryClient.ensureQueryData(publicCollectionQuery(params.slug,params.collectionSlug)),
  head:({loaderData})=>collectionPageHead(loaderData),
  errorComponent:()=> <div className="grid min-h-screen place-items-center text-sm">Não foi possível carregar esta coleção.</div>,
  notFoundComponent:()=> <div className="grid min-h-screen place-items-center text-sm">Coleção não encontrada.</div>,
  component:CollectionPage,
});
function CollectionPage(){const {slug,collectionSlug}=Route.useParams();return <PublicCollectionPage slug={slug} collectionSlug={collectionSlug}/>;}

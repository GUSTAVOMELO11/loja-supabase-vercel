import { cartDrawerClean, openSideCart } from "@/lib/cart-drawer";
import { SideCartHost } from "@/components/sn/SideCartHost";
import { useSuspenseQuery } from '@tanstack/react-query';
import { publicCollectionQuery } from '@/lib/public-collection';
import { SnHeader } from '@/components/sn/SnHeader';
import { StoreTypography } from '@/components/sn/StoreTypography';
import { StoreFooter } from '@/components/store/StoreFooter';
import { CollectionProducts } from '@/components/sn/CollectionProducts';
import { storePaletteVars } from '@/lib/store-palette';

export function PublicCollectionPage({slug,collectionSlug}:{slug:string;collectionSlug:string}){
  const {data}=useSuspenseQuery(publicCollectionQuery(slug,collectionSlug));
  return <div className="min-h-screen bg-background font-sn-body text-sn-ink" data-store-typography="" data-store-palette={data.store.home?.palette_version} style={storePaletteVars(data.store)}><StoreTypography typography={data.store.home?.typography} checkout={data.store.home?.new_checkout}/><SnHeader store={data.store} {...(cartDrawerClean(data.store.home?.cart_drawer) ? { onCart: openSideCart } : {})}/>{cartDrawerClean(data.store.home?.cart_drawer) && <SideCartHost store={data.store} config={data.store.home?.cart_drawer}/>}<CollectionProducts store={data.store} collection={data.collection} products={data.products}/><StoreFooter store={data.store}/></div>;
}

import type { StoreSettings } from "@/lib/product-types";
import { StoreFooter } from "./StoreFooter";
import { StoreHomeLink } from "./StoreBranding";
import { StorePageContent } from './StorePageContent';
import { StoreTypography } from '@/components/sn/StoreTypography';
import { SnHeader } from '@/components/sn/SnHeader';
import { PolicyModel } from './PolicyModel';
import { resolvePolicyPage } from '@/lib/policy-page';
import { storePaletteVars } from '@/lib/store-palette';

export function PolicyPage({ store, title, content }: { store: StoreSettings; title: string; content: string }) {
  const ids:Record<string,string>={'Política de Privacidade':'privacy','Política de Reembolso':'refund','Política de Entrega':'shipping','Termos de Uso':'terms'};
  const page=store.pages?.find(p=>p.id===ids[title]);
  const model=resolvePolicyPage(store.home?.policy_page);
  if(model)return <div data-store-typography data-store-palette={store.home?.palette_version} style={storePaletteVars(store)} className="min-h-screen bg-background text-foreground font-sn-body"><StoreTypography typography={store.home?.typography} checkout={store.home?.new_checkout}/><SnHeader store={store}/><main><PolicyModel store={store} config={model} title={page?.managed?page.title:title}>{page?.managed?<StorePageContent page={page} store={store} hideTitle/>:content?content.split(/\n\s*\n/).map((t,i)=><p key={i}>{t.trim()}</p>):<p>Conteúdo ainda não informado pela loja.</p>}</PolicyModel></main><StoreFooter store={store}/></div>;
  if(page?.managed)return <div data-store-typography data-store-palette={store.home?.palette_version} style={storePaletteVars(store)} className="min-h-screen bg-background text-foreground font-sn-body"><StoreTypography typography={store.home?.typography} checkout={store.home?.new_checkout}/><SnHeader store={store}/><main className="mx-auto max-w-4xl px-4 py-8"><StorePageContent page={page} store={store}/></main><StoreFooter store={store}/></div>;
  return <div data-store-typography data-store-palette={store.home?.palette_version} style={storePaletteVars(store)} className="min-h-screen bg-surface"><StoreTypography typography={store.home?.typography} checkout={store.home?.new_checkout}/><SnHeader store={store} /><main className="mx-auto max-w-[520px] lg:max-w-4xl bg-card"><article className="min-h-[60vh] px-5 py-8"><StoreHomeLink store={store} className="text-[12px] font-bold text-primary">Voltar para a loja</StoreHomeLink><h1 className="mt-4 text-[22px] font-extrabold">{title}</h1>{content ? <p className="mt-5 whitespace-pre-wrap text-[13px] leading-6 text-muted-foreground">{content}</p> : <p className="mt-5 text-[13px] text-muted-foreground">Conteúdo ainda não informado pela loja.</p>}</article><StoreFooter store={store} /></main></div>;
}

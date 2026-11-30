import { createServerFn } from '@tanstack/react-start';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { z } from 'zod';
import { assertPageSlug, builtinPages, storePageSchema, type StorePage } from './store-pages';

const scope = z.object({store_id:z.string().uuid()});
export const listStorePages = createServerFn({method:'POST'}).middleware([requireAdminAuth]).inputValidator((d:unknown)=>scope.parse(d)).handler(async({data,context})=>{
  const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(error||!admin)throw new Error('Acesso restrito ao administrador.');
  const {data:store,error:se}=await context.supabase.from('store_settings').select('policies,tracking_page').eq('id',data.store_id).single();
  if(se||!store)throw new Error('Loja não encontrada.');
  const [drafts,published]=await Promise.all([context.supabase.from('store_page_drafts').select('id,content').eq('store_id',data.store_id),context.supabase.from('store_pages').select('id,content').eq('store_id',data.store_id)]);
  if(drafts.error||published.error)throw new Error('Não foi possível carregar as páginas.');
  const live=(published.data??[]).map(r=>storePageSchema.parse(r.content));
  const saved=(drafts.data??[]).map(r=>storePageSchema.parse(r.content));
  const existing=builtinPages(store as unknown as Parameters<typeof builtinPages>[0]);
  const all=new Map<string,StorePage>([...existing,...live,...saved].map(p=>[p.id,p]));
  return {pages:[...all.values()],published:live};
});
export const saveStorePage = createServerFn({method:'POST'}).middleware([requireAdminAuth]).inputValidator((d:unknown)=>scope.extend({page:storePageSchema}).parse(d)).handler(async({data,context})=>{
  const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(error||!admin)throw new Error('Acesso restrito ao administrador.');
  const {data:store}=await context.supabase.from('store_settings').select('id').eq('id',data.store_id).single();
  if(!store)throw new Error('Loja não encontrada.');
  const [drafts,live]=await Promise.all([context.supabase.from('store_page_drafts').select('content').eq('store_id',data.store_id),context.supabase.from('store_pages').select('content').eq('store_id',data.store_id)]);
  if(drafts.error||live.error)throw new Error('Não foi possível validar os endereços.');
  assertPageSlug(data.page,[...(drafts.data??[]),...(live.data??[])].map(r=>storePageSchema.parse(r.content)));
  const {error:saveError}=await context.supabase.from('store_page_drafts').upsert({store_id:data.store_id,id:data.page.id,content:data.page as never,updated_at:new Date().toISOString()});
  if(saveError)throw new Error('Não foi possível salvar a página.');
  return {ok:true};
});
export const changeStorePage = createServerFn({method:'POST'}).middleware([requireAdminAuth]).inputValidator((d:unknown)=>scope.extend({id:z.string().max(120),action:z.enum(['publish','hide','delete']),page:storePageSchema.optional()}).parse(d)).handler(async({data,context})=>{
  const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(error||!admin)throw new Error('Acesso restrito ao administrador.');
  if(data.action==='publish'){
    if(!data.page||data.page.id!==data.id)throw new Error('Página inválida.');
    const {data:rows,error:readError}=await context.supabase.from('store_pages').select('content').eq('store_id',data.store_id);
    if(readError)throw new Error('Não foi possível verificar as páginas.');
    assertPageSlug(data.page,(rows??[]).map(r=>storePageSchema.parse(r.content)));
    for(const block of data.page.blocks){if(block.page&&!['home','privacy','refund','shipping','terms','tracking',...(rows??[]).map(r=>storePageSchema.parse(r.content).id)].includes(block.page))throw new Error('O botão aponta para uma página indisponível.');}
  }
  const {error:changeError}=await context.supabase.rpc('mutate_store_page',{p_store_id:data.store_id,p_id:data.id,p_action:data.action,p_content:(data.page??null) as never});
  if(changeError)throw new Error(changeError.message);
  return {ok:true};
});
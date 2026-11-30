import { describe,expect,it,vi,beforeEach } from 'vitest';
const state=vi.hoisted(()=>({admin:true,mutate:vi.fn(),draft:vi.fn()}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{const b={middleware:()=>b,inputValidator:()=>b,handler:(h:unknown)=>h};return b;}}));
vi.mock('@/lib/admin-auth-middleware',()=>({requireAdminAuth:{}}));
import { changeStorePage,saveStorePage } from './store-pages.functions';
import {createPage} from './store-pages';
type Handler=(args:{data:unknown;context:unknown})=>Promise<unknown>;
function context(){return {userId:'admin',supabase:{rpc:async(name:string,args:unknown)=>{if(name==='has_role')return {data:state.admin,error:null};state.mutate(args);return {error:null};},from:(table:string)=>{const q={select:()=>q,eq:()=>q,single:async()=>({data:{id:'nova-loja'}}),upsert:async(v:unknown)=>{state.draft(v);return {error:null};},then:(resolve:(v:unknown)=>unknown)=>resolve({data:[],error:null})};return q;}}};}
beforeEach(()=>{state.admin=true;vi.clearAllMocks();});
describe('Publicação individual de páginas',()=>{
 it('salvar escreve somente o rascunho e nunca publica',async()=>{await (saveStorePage as unknown as Handler)({data:{store_id:'nova-loja',page:createPage()},context:context()});expect(state.draft).toHaveBeenCalledOnce();expect(state.mutate).not.toHaveBeenCalled();});
 it('publica somente a página e a loja explicitamente selecionadas',async()=>{const page=createPage();await (changeStorePage as unknown as Handler)({data:{store_id:'nova-loja',id:page.id,action:'publish',page},context:context()});expect(state.mutate).toHaveBeenCalledWith({p_store_id:'nova-loja',p_id:page.id,p_action:'publish',p_content:page});});
 it('recusa publicação por usuário sem acesso administrativo',async()=>{state.admin=false;const page=createPage();await expect((changeStorePage as unknown as Handler)({data:{store_id:'nova-loja',id:page.id,action:'publish',page},context:context()})).rejects.toThrow('administrador');expect(state.mutate).not.toHaveBeenCalled();});
});
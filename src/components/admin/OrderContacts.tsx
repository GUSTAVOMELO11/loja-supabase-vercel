import { useState, useMemo } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { Users, Search, Loader2 } from 'lucide-react';
import { listAdminOrders } from '@/lib/admin.functions';
import { orderContacts } from '@/lib/admin-analytics';

export function OrderContacts({storeId, days}: {storeId:string;days:number}) {
  const load = useServerFn(listAdminOrders);
  const [query,setQuery] = useState('');
  const [status,setStatus] = useState('');
  const {data=[],isFetching,error} = useQuery({queryKey:['admin-contact-orders',storeId,days],queryFn:()=>load({data:{store_id:storeId,status:'',from:new Date(Date.now()-days*86400000).toLocaleDateString('en-CA',{timeZone:'America/Fortaleza'}),to:''}})});
  const contacts = useMemo(()=>orderContacts(data),[data]);
  const filtered = contacts.filter(c=>(!status || c.status===status) && `${c.name} ${c.email} ${c.orders.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="admin-contacts min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="admin-section-title flex items-center gap-2"><Users size={18} className="text-primary"/>Contatos e leads <span className="text-xs font-normal text-muted-foreground">{contacts.length}</span></h2><p className="mt-1 text-xs text-muted-foreground">Contatos registrados em pedidos · período selecionado</p></div><div className="flex min-w-0 flex-wrap gap-2"><label className="flex items-center gap-2 rounded-md border border-input bg-card px-3"><Search size={15} className="text-muted-foreground"/><input aria-label="Pesquisar contatos" placeholder="Nome, e-mail ou pedido" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-0 bg-transparent py-2 text-xs"/></label><select aria-label="Situação do contato" value={status} onChange={e=>setStatus(e.target.value)} className="rounded-md border border-input bg-card px-3 py-2 text-xs"><option value="">Todas as situações</option><option>Pago</option><option>Pendente</option><option>Pedido criado</option></select></div></div>
    {isFetching ? <Loader2 className="mx-auto my-8 animate-spin text-primary"/> : error ? <p className="py-6 text-sm text-destructive">Não foi possível carregar os contatos.</p> : filtered.length===0 ? <div className="py-8 text-center text-sm text-muted-foreground">Nenhum contato encontrado neste período.</div> : <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-xs"><thead className="border-b border-border text-muted-foreground"><tr>{['Cliente / e-mail','Telefone','Origem','Primeiro pedido','Situação','Pedidos'].map(h=><th key={h} className="whitespace-nowrap px-3 py-3 font-medium">{h}</th>)}</tr></thead><tbody>{filtered.map(c=><tr key={`${c.storeId}:${c.email}`} className="border-b border-border"><td className="px-3 py-3"><p className="font-semibold">{c.name}</p><p className="mt-1 text-muted-foreground">{c.email}</p></td><td className="px-3 py-3 text-muted-foreground">—</td><td className="px-3 py-3 text-muted-foreground">—</td><td className="whitespace-nowrap px-3 py-3">{new Date(c.date).toLocaleString('pt-BR')}</td><td className="px-3 py-3"><span className={c.status==='Pago'?'text-success':c.status==='Pendente'?'text-warning':'text-muted-foreground'}>{c.status}</span></td><td className="px-3 py-3">{c.orders.join(', ')}</td></tr>)}</tbody></table></div>}
    <p className="mt-3 text-[11px] text-muted-foreground">Contatos sem pedido ainda não são registrados. Telefone e origem não estão disponíveis nesta consulta.{data.length>=1000?' Até 1.000 pedidos por período.':''}</p>
  </section>;
}
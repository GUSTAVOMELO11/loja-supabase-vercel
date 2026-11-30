import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, CreditCard, Package, QrCode, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";
import { getAdminStore, listAdminOrders } from "@/lib/admin.functions";
import { PAYMENT_PROVIDERS } from "@/lib/payments/catalog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const searchSchema = z.object({ store_id: z.string().uuid().optional().catch(undefined), status: z.string().max(40).optional().catch(undefined), from: z.string().optional(), to: z.string().optional() });
export const Route = createFileRoute("/_authenticated/admin/pedidos")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({ meta: [
    { title: "Pedidos da loja | Gustavo Administração" },
    { name: "description", content: "Histórico de pedidos da loja selecionada, com situação, Pix, cartão e gateway de pagamento." },
    { property: "og:title", content: "Pedidos da loja | Gustavo Administração" },
    { property: "og:description", content: "Pedidos e pagamentos separados por loja." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: OrdersPage,
  errorComponent: ({ error }) => <p role="alert" className="p-6">{error instanceof Error ? error.message : "Não foi possível carregar os pedidos."}</p>,
});
const STATUS: Record<string, string> = { aguardando_pagamento: "Pendente", pago: "Aprovado", reembolso_parcial: "Reembolso parcial", reembolsado: "Reembolsado", cancelado: "Cancelado", expirado: "Expirado", recusado: "Recusado", contestado: "Contestado" };
const PAID = new Set(["pago", "reembolso_parcial"]);
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (v: string) => new Date(v).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });
const gateway = (id: string | null) => PAYMENT_PROVIDERS.find(p => p.id === id)?.name ?? id ?? "Não informado";
type Order = Awaited<ReturnType<typeof listAdminOrders>>[number];
function Status({ order }: { order: Order }) {
  return <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${PAID.has(order.status) ? 'border-success/30 bg-success/10 text-success' : order.status === 'aguardando_pagamento' ? 'border-warning/30 bg-warning/10 text-warning' : 'border-border text-muted-foreground'}`}>{STATUS[order.status] ?? order.status.replace(/_/g, ' ')}</span>;
}
function OrdersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const storeId = search.store_id;
  const status = search.status ?? '', from = search.from ?? '', to = search.to ?? '';
  const list = useServerFn(listAdminOrders), store = useServerFn(getAdminStore);
  const [selected, setSelected] = useState<Order | null>(null);
  const [method, setMethod] = useState('');
  const { data: info } = useQuery({ queryKey: ['order-store', storeId], enabled: Boolean(storeId), queryFn: () => { if (!storeId) throw new Error('Selecione uma loja.'); return store({ data: { id: storeId } }); } });
  const { data = [], isFetching, error, refetch } = useQuery({ queryKey: ['admin-orders', storeId, status, from, to], enabled: Boolean(storeId), queryFn: () => { if (!storeId) throw new Error('Selecione uma loja.'); return list({ data: { store_id: storeId, status, from, to } }); } });
  const rows = useMemo(() => data.filter(o => !method || o.payment_method === method), [data, method]);
  const paid = rows.filter(o => PAID.has(o.status));
  const setFilter = (key: 'status' | 'from' | 'to', value: string) => void navigate({ search: prev => ({ ...prev, [key]: value || undefined }) });
  if (!storeId) return <main className="mx-auto max-w-6xl px-5 py-8"><h1 className="text-2xl font-bold">Pedidos</h1><p className="my-4 text-muted-foreground">Selecione uma loja para consultar seus pedidos.</p><Button asChild><Link to="/admin">Selecionar loja</Link></Button></main>;
  return <main className="mx-auto max-w-6xl space-y-5 px-3 py-5 sm:px-6">
    <Link to="/admin/loja/$storeId" params={{ storeId }} className="inline-flex items-center gap-1 text-xs font-bold text-primary"><ChevronLeft size={16} />Voltar ao painel da loja</Link>
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Pedidos</h1><p className="mt-1 text-sm text-muted-foreground">{info?.store.name ?? 'Loja selecionada'}</p></div><Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>Atualizar</Button></header>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Pedidos', rows.length], ['Pagos', paid.length], ['Pendentes', rows.filter(o => o.status === 'aguardando_pagamento').length], ['Vendido (pagos)', brl(paid.reduce((s,o) => s+o.total,0))]].map(([label,value]) => <div key={label} className="rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-xl font-bold tnum">{value}</p></div>)}</div>
    <div className="grid gap-3 border-y border-border py-4 sm:grid-cols-4">
      <label className="text-xs text-muted-foreground">Status<select aria-label="Status" value={status} onChange={e => setFilter('status',e.target.value)} className="mt-2 w-full rounded-lg border border-input bg-card p-2 text-foreground"><option value="">Todos</option>{Object.entries(STATUS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="text-xs text-muted-foreground">Método<select aria-label="Método" value={method} onChange={e => setMethod(e.target.value)} className="mt-2 w-full rounded-lg border border-input bg-card p-2 text-foreground"><option value="">Todos</option><option value="pix">Pix</option><option value="card">Cartão</option></select></label>
      {(['from','to'] as const).map(k => <label key={k} className="text-xs text-muted-foreground">{k === 'from' ? 'De' : 'Até'}<input type="date" value={k === 'from' ? from : to} onChange={e => setFilter(k,e.target.value)} className="mt-2 w-full rounded-lg border border-input bg-card p-2 text-foreground" /></label>)}
    </div>
    {(status || from || to || method) && <Button variant="ghost" size="sm" onClick={() => { setMethod(''); void navigate({search: {store_id: storeId}}); }}>Limpar filtros</Button>}
    {error && <p role="alert" className="text-destructive">{error.message}</p>}
    {isFetching ? <div className="grid place-items-center py-10"><Loader2 className="animate-spin text-primary" /></div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-border text-xs text-muted-foreground"><tr>{['Pedido / Cliente','Data','Valor','Método','Status','Gateway',''].map((h,i) => <th key={i} className="whitespace-nowrap px-3 py-4 font-medium">{h}</th>)}</tr></thead><tbody>{rows.map(o => <tr key={o.order_number} className="border-b border-border hover:bg-card"><td className="px-3 py-4"><p className="font-semibold">{o.order_number}</p><p className="mt-1 text-xs text-muted-foreground">{o.customer_name}</p></td><td className="whitespace-nowrap px-3 py-4 text-xs text-muted-foreground">{date(o.created_at)}</td><td className="whitespace-nowrap px-3 py-4 font-semibold tnum">{brl(o.total)}</td><td className="px-3 py-4"><span className="inline-flex items-center gap-2">{o.payment_method === 'pix' ? <QrCode size={17} className="text-primary"/> : <CreditCard size={17} className="text-primary"/>}{o.payment_method === 'pix' ? 'Pix' : 'Cartão'}</span></td><td className="whitespace-nowrap px-3 py-4"><Status order={o}/></td><td className="whitespace-nowrap px-3 py-4"><span className="inline-flex items-center gap-2"><Package size={17} className="text-muted-foreground"/>{gateway(o.payment_provider)}</span></td><td className="px-3 py-4"><Button variant="outline" size="sm" onClick={() => setSelected(o)}>Ver pedido</Button></td></tr>)}</tbody></table>{rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhum pedido encontrado nesta loja com esses filtros.</p>}</div>}
    {data.length >= 1000 && <p className="text-xs text-muted-foreground">Mostrando os 1000 pedidos mais recentes. Refine o período para consultar os anteriores.</p>}
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelected(null); }}><DialogContent className="admin-premium max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Pedido {selected?.order_number}</DialogTitle></DialogHeader>{selected && <div className="space-y-4 text-sm"><Status order={selected}/><dl className="grid grid-cols-2 gap-4">{[['Cliente',selected.customer_name],['E-mail',selected.customer_email],['Produto',selected.product_title],['Total',brl(selected.total)],['Método',selected.payment_method === 'pix' ? 'Pix' : 'Cartão'],['Gateway',gateway(selected.payment_provider)],['Transação',selected.transaction_id ?? 'Não informada'],['Situação no gateway',selected.provider_status ?? 'Não informada']].map(([label,value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value || '—'}</dd></div>)}</dl><div className="space-y-3 border-t border-border pt-4"><h2 className="font-semibold">Itens do pedido</h2>{selected.items.map((item, index) => <div key={index} className="rounded-lg border border-border p-3"><p className="font-medium">{item.quantity}× {item.title}</p><p className="text-xs text-muted-foreground">{Object.entries(item.variant_labels).map(([k,v]) => `${k}: ${v}`).join(' · ')}{item.sku ? ` · SKU: ${item.sku}` : ''}</p><p className="mt-1">{brl(item.unit_price * item.quantity)}</p></div>)}</div><div className="border-t border-border pt-4"><h2 className="mb-3 font-semibold">Histórico</h2><p>Criado em {date(selected.created_at)}</p>{selected.paid_at && <p className="mt-2 text-success">Pagamento confirmado em {date(selected.paid_at)}</p>}</div></div>}</DialogContent></Dialog>
  </main>;
}

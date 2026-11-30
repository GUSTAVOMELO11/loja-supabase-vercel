import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, BarChart, Bar } from 'recharts';
import type { DashboardMetrics } from '@/lib/store-dashboard';
import { dashboardHighlights } from '@/lib/admin-analytics';
import { brl } from '@/lib/format';
import { TrendingUp, CreditCard, CheckCircle2, Clock3, ShoppingBag, QrCode, Wallet, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function DashboardAnalytics({ metrics: m }: { metrics: DashboardMetrics }) {
  const [chart, setChart] = useState<'sales' | 'pix'>('sales');
  const h = dashboardHighlights(m);
  const cards = [
    {label:'Valor total vendido',value:brl(m.grossRevenue),icon:Wallet,hint:'Somente pedidos pagos'},
    {label:'Total de pedidos',value:m.totalOrders,icon:ShoppingBag,hint:'No período selecionado'},
    {label:'Pedidos pagos',value:m.paidOrders,icon:CheckCircle2,hint:`${h.paidRate}% dos pedidos`},
    {label:'Pedidos pendentes',value:m.pendingOrders,icon:Clock3,hint:`${h.pendingRate}% dos pedidos`},
    {label:'Compras via Pix',value:m.pix.generated,icon:QrCode,hint:`${m.pix.paid} pagas · ${brl(m.pix.paidValue)}`},
    {label:'Compras via cartão',value:m.card.total,icon:CreditCard,hint:`${m.card.approved} aprovadas · ${m.card.refused} recusadas`},
    {label:'Ticket médio',value:brl(h.averageTicket),icon:Receipt,hint:'Valor vendido ÷ pedidos pagos'},
    {label:'Aprovação de cartão',value:`${h.cardApproval}%`,icon:TrendingUp,hint:'Aprovados ÷ pedidos via cartão'},
  ];
  const series = m.series.length ? m.series : [{date:'Sem pedidos',faturamento:0,pixGerados:0,pixPagos:0}];
  const distribution = [{name:'Pagos',pedidos:m.paidOrders},{name:'Pendentes',pedidos:m.pendingOrders},{name:'Outros',pedidos:Math.max(0,m.totalOrders-m.paidOrders-m.pendingOrders)}];
  const tooltip = {background:'var(--card)',border:'1px solid var(--border)',color:'var(--foreground)',borderRadius:8};
  return <>
    <section className="admin-metrics grid grid-cols-2 gap-3 xl:grid-cols-4">{cards.map(({label,value,icon:Icon,hint})=><article key={label} className="admin-metric rounded-lg border border-border bg-card p-4"><div className="flex items-start justify-between gap-2"><p className="admin-metric-label text-muted-foreground">{label}</p><span className="admin-metric-icon grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Icon size={17}/></span></div><p className="admin-metric-value mt-3 tnum">{value}</p><p className="admin-metric-hint mt-2 text-muted-foreground">{hint}</p></article>)}</section>
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="admin-chart-panel min-w-0 lg:col-span-2"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="admin-section-title">{chart==='sales'?'Evolução de vendas':'Fluxo de Pix'}</h2><div className="flex gap-1"><Button size="sm" variant={chart==='sales'?'default':'ghost'} onClick={()=>setChart('sales')}>Vendas</Button><Button size="sm" variant={chart==='pix'?'default':'ghost'} onClick={()=>setChart('pix')}>Pix</Button></div></div><div className="admin-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={series} margin={{left:0,right:12,top:12,bottom:0}}><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="date" tick={{fill:'var(--muted-foreground)',fontSize:12}} tickFormatter={v=>v==='Sem pedidos'?v:String(v).slice(5).split('-').reverse().join('/')}/><YAxis tick={{fill:'var(--muted-foreground)',fontSize:12}} width={48} allowDecimals={chart==='sales'}/><Tooltip contentStyle={tooltip} formatter={v=>chart==='sales'?brl(Number(v)):Number(v)}/><Area type="monotone" dataKey={chart==='sales'?'faturamento':'pixGerados'} name={chart==='sales'?'Vendas pagas':'Pix gerados'} stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.12} isAnimationActive={false}/>{chart==='pix' && <Area type="monotone" dataKey="pixPagos" name="Pix pagos" stroke="var(--success)" fill="var(--success)" fillOpacity={0.08} isAnimationActive={false}/>}</AreaChart></ResponsiveContainer></div></section>
      <section className="admin-chart-panel min-w-0"><h2 className="admin-section-title mb-4">Pedidos por status</h2><div className="admin-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={distribution}><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="name" tick={{fill:'var(--muted-foreground)',fontSize:12}}/><YAxis allowDecimals={false} width={28} tick={{fill:'var(--muted-foreground)',fontSize:12}}/><Tooltip contentStyle={tooltip}/><Bar dataKey="pedidos" name="Pedidos" fill="var(--primary)" radius={[4,4,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div></section>
    </div>
    <div className="flex flex-wrap gap-x-6 gap-y-2 border-y border-border py-3 text-xs text-muted-foreground"><span>Pix <b className="text-primary">{m.pix.generated}</b></span><span>Cartão <b className="text-foreground">{m.card.total}</b></span><span>Conversão da loja <b className="text-foreground">—</b></span><span>Valor líquido <b className="text-foreground">—</b></span></div>
  </>;
}
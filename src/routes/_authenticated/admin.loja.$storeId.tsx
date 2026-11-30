import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Brush, CreditCard, Loader2, Package, QrCode } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DashboardAnalytics } from "@/components/admin/DashboardAnalytics";
import { AdminBanner } from "@/components/admin/AdminBanner";
import { OrderContacts } from "@/components/admin/OrderContacts";
import { brl } from "@/lib/format";
import { storeDashboard } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/loja/$storeId")({
  head: () => ({
    meta: [
      { title: "Dashboard da loja | Administração" },
      { name: "description", content: "Vendas, pedidos e análise de Pix da loja selecionada." },
      { property: "og:title", content: "Dashboard da loja" },
      { property: "og:description", content: "Resultados da loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StoreDashboard,
});

const PERIODS = [{ d: 1, l: "Hoje" }, { d: 7, l: "7 dias" }, { d: 30, l: "30 dias" }, { d: 90, l: "90 dias" }];

function Card({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-card p-4 shadow-card-soft">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-[19px] font-extrabold tnum">{value}</p>
      {hint && <p className="mt-0.5 text-[10.5px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function StoreDashboard() {
  const { storeId } = Route.useParams();
  const [days, setDays] = useState(30);
  const load = useServerFn(storeDashboard);
  const { data, isLoading, error } = useQuery({ queryKey: ["store-dashboard", storeId, days], queryFn: () => load({ data: { store_id: storeId, days } }) });

  if (isLoading) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  if (error || !data) return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div><p className="text-[14px] font-bold">{error?.message ?? "Erro ao carregar."}</p><Link to="/admin" className="mt-2 inline-block text-[13px] font-bold text-primary">Voltar às lojas</Link></div>
    </div>
  );

  const m = data.metrics;

  return (
    <main className="admin-dashboard mx-auto space-y-5">
      <div className="admin-dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/admin" className="inline-flex items-center gap-1 text-[12px] font-bold text-muted-foreground hover:text-foreground"><ArrowLeft size={14} /> Trocar loja</Link>
          <h1 className="mt-2 text-[30px] font-bold tracking-tight">{data.store.name}</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">Visão geral <span aria-hidden="true">·</span><span className={data.store.active ? "text-success" : "text-muted-foreground"}>{data.store.active ? "Loja ativa" : "Loja inativa"}</span></p>
        </div>
        <div className="admin-dashboard-actions flex flex-wrap gap-2">
          <Link to="/admin/editor" search={{ store_id: storeId }} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12.5px] font-bold text-primary-foreground"><Brush size={15} />Editar loja</Link>
          <Link to="/admin/editor" search={{ store_id: storeId, pagina: "product" }} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-[12.5px] font-bold"><Package size={15} />Editar página de produto</Link>
        </div>
      </div>

      <AdminBanner />

      <div className="admin-periods flex gap-1.5">
        {PERIODS.map((p) => (
          <Button key={p.d} size="sm" variant={days === p.d ? "default" : "outline"} aria-pressed={days === p.d} onClick={() => setDays(p.d)}>{p.l}</Button>
        ))}
      </div>

      <DashboardAnalytics metrics={m} />
      <OrderContacts storeId={storeId} days={days} />

      <section className="rounded-xl bg-card p-4 shadow-card-soft">
        <div className="flex items-center gap-2"><QrCode size={16} /><h2 className="text-[14px] font-extrabold">Análise de Pix</h2></div>
        <p className="mt-0.5 text-[11.5px] text-muted-foreground">
          Desde {new Date(data.since).toLocaleDateString("pt-BR")} · {m.pix.generated} cobranças consideradas · Taxa = Pix pagos ÷ Pix gerados × 100
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Card label="Pix gerados" value={String(m.pix.generated)} hint={brl(m.pix.generatedValue)} />
          <Card label="Pix pagos" value={String(m.pix.paid)} hint={brl(m.pix.paidValue)} />
          <Card label="Pix pendentes" value={String(m.pix.pending)} hint={brl(m.pix.pendingValue)} />
          <Card label="Pix expirados" value={String(m.pix.expired)} />
          <Card label="Pix cancelados" value={String(m.pix.canceled)} />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[28px] font-extrabold tnum text-primary">{m.pix.paymentRate}%</span>
          <span className="text-[12px] text-muted-foreground">taxa de pagamento dos Pix ({m.pix.paid} de {m.pix.generated})</span>
        </div>
        {m.pix.generated === 0 && <p className="mt-3 text-xs text-muted-foreground">Nenhum Pix gerado neste período.</p>}
      </section>

      <section className="rounded-xl bg-card p-4 shadow-card-soft">
        <div className="flex items-center gap-2"><CreditCard size={16} /><h2 className="text-[13px] font-extrabold">Pedidos recentes</h2></div>
        {data.recent.length === 0 ? <p className="mt-2 text-[12.5px] text-muted-foreground">Nenhum pedido neste período.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {data.recent.map((o) => (
              <li key={o.order_number} className="flex justify-between gap-3 py-2 text-[12.5px]">
                <span className="min-w-0 truncate"><b>{o.order_number}</b> · {o.name} · {o.method === "pix" ? "Pix" : "Cartão"}</span>
                <span className="shrink-0 text-right"><b className="tnum">{brl(o.total)}</b> <span className="text-[11px] uppercase text-muted-foreground">{o.status.replace(/_/g, " ")}</span></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

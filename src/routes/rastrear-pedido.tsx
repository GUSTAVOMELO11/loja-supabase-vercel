import { createFileRoute, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Package, ShieldCheck, Truck } from "lucide-react";
import { getStoreSettings } from "@/lib/store.functions";
import { requestTrackingCode, verifyTrackingCode } from "@/lib/tracking.functions";
import { storePaletteVars } from "@/lib/store-palette";
import { ROOT_STOREFRONT_ID } from "@/lib/storefront-urls";

import type { TrackingPageSettings } from "@/lib/product-types";
import { pageAppearance } from '@/components/store/StorePageContent';
import { StoreTypography } from '@/components/sn/StoreTypography';
import { SnHeader } from '@/components/sn/SnHeader';
import { StoreFooter } from '@/components/store/StoreFooter';
import { TrackingPageHeader } from '@/components/store/TrackingPageHeader';
import { OrderTrackingPage } from '@/components/store/OrderTrackingPage';

type TrackingResult = Awaited<ReturnType<typeof verifyTrackingCode>>;

export const Route = createFileRoute("/rastrear-pedido")({
  validateSearch: (search: Record<string, unknown>) => ({ loja: typeof search["loja"] === "string" ? (search["loja"] as string) : undefined }),
  loaderDeps: ({ search }) => ({ loja: search.loja }),
  loader: async ({ deps }) => {const store=await getStoreSettings(deps.loja?{data:{slug:deps.loja}}:undefined);if(!store)throw notFound();return store;},
  head: ({loaderData}) => ({
    meta: [
      { title: `${loaderData?.pages?.find(p=>p.id==='tracking')?.seo_title||'Rastrear meu pedido'} | ${loaderData?.name||'Vitrine Brasil'}` },
      { name: "description", content: loaderData?.pages?.find(p=>p.id==='tracking')?.seo_description||"Acompanhe o status da sua compra de forma simples e segura." },
      { property: "og:title", content: `${loaderData?.pages?.find(p=>p.id==='tracking')?.seo_title||'Rastrear meu pedido'} | ${loaderData?.name||'Vitrine Brasil'}` },
      { property: "og:description", content: loaderData?.pages?.find(p=>p.id==='tracking')?.seo_description||"Acompanhe o status da sua compra de forma simples e segura." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackingPage,
});

function TrackingPage() {
  const store = Route.useLoaderData();
  const page = store.pages?.find(p=>p.id==='tracking');
  const { loja } = Route.useSearch();
  const cfg: Required<TrackingPageSettings> = {
    title: page?.title || store.tracking_page?.title || "Rastrear meu pedido",
    subtitle: page?.tracking?.subtitle || store.tracking_page?.subtitle || "Acompanhe o status da sua compra de forma simples e rápida.",
    input_label: page?.tracking?.input_label || store.tracking_page?.input_label || "CPF ou e-mail utilizado na compra",
    input_placeholder: page?.tracking?.input_placeholder || store.tracking_page?.input_placeholder || "Digite seu CPF ou e-mail",
    button_label: page?.tracking?.button_label || store.tracking_page?.button_label || "Consultar pedido",
    security_note:
      page?.tracking?.security_note || store.tracking_page?.security_note ||
      "Antes de mostrar as informações da compra, será necessário confirmar a identidade do cliente.",
  };
  const primary = store.checkout?.primary_color || "#fe2c55";

  const requestFn = useServerFn(requestTrackingCode);
  const verifyFn = useServerFn(verifyTrackingCode);
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"identify" | "code" | "result">("identify");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<Extract<TrackingResult, { ok: true }> | null>(null);

  const submitIdentifier = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await requestFn({ data: { identifier, store_slug: loja } });
      if (!res.ok) {
        if (res.reason === "invalid_identifier") setMessage("Informe um CPF ou e-mail válido.");
        else if (res.reason === "rate_limited") setMessage("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
        else if (res.reason === "email_unavailable") setMessage("O envio do código de verificação está temporariamente indisponível. Tente novamente mais tarde.");
        else setMessage("Não foi possível iniciar a consulta agora. Tente novamente mais tarde.");
        return;
      }
      setMessage("Se houver uma compra com esses dados, enviamos um código de verificação para o e-mail cadastrado.");
      setStep("code");
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await verifyFn({ data: { identifier, code, store_slug: loja } });
      if (!res.ok) {
        setMessage(res.reason === "rate_limited" ? "Muitas tentativas. Solicite um novo código." : "Código inválido ou expirado. Confira e tente novamente.");
        return;
      }
      setResult(res);
      setStep("result");
    } finally {
      setBusy(false);
    }
  };

  if (store.id === ROOT_STOREFRONT_ID) return <div data-store-typography data-store-palette={store.home?.palette_version} style={storePaletteVars(store)}>
    <StoreTypography typography={store.home?.typography} checkout={store.home?.new_checkout}/>
    <OrderTrackingPage store={store} config={cfg} step={step} identifier={identifier} code={code} busy={busy} message={message} result={result}
      onIdentifierChange={setIdentifier} onCodeChange={setCode} onIdentify={e => void submitIdentifier(e)} onVerify={e => void submitCode(e)}
      onBack={() => { setStep('identify'); setCode(''); setMessage(null); }}
      onReset={() => { setStep('identify'); setIdentifier(''); setCode(''); setResult(null); }}
      header={page?.managed ? <SnHeader store={store}/> : undefined} footer={page?.managed ? <StoreFooter store={store}/> : undefined}/>
  </div>;

  return (
    <div className="min-h-screen bg-surface font-sn-body text-foreground" data-store-typography data-store-palette={store.home?.palette_version} style={storePaletteVars(store)}>
      <StoreTypography typography={store.home?.typography} checkout={store.home?.new_checkout}/>
      {page?.managed?<SnHeader store={store}/>:<TrackingPageHeader store={store}/>}
      <main className="mx-auto w-full max-w-[520px] px-4 py-8">
        <div className={page?.managed?'store-page-content':'rounded-2xl border border-black/10 bg-white p-6 shadow-sm'} style={page?.managed?pageAppearance(page.style):undefined}>
          <h1 className="flex items-center gap-2 text-[20px] font-semibold">
            <Package size={22} strokeWidth={1.8} /> {cfg.title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-black/60">{cfg.subtitle}</p>

          {step === "identify" && (
            <form onSubmit={(e) => void submitIdentifier(e)} className="mt-5 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[13px] font-semibold">{cfg.input_label}</span>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={cfg.input_placeholder}
                  autoComplete="email"
                  className="h-12 w-full rounded-full border border-black/15 bg-white px-4 text-[14px] outline-none focus:border-black/40"
                />
              </label>
              <button
                type="submit"
                disabled={busy || identifier.trim().length < 3}
                className="h-12 w-full rounded-full text-[14px] font-semibold text-white disabled:opacity-50"
                style={{ background: primary }}
              >
                {busy ? "Consultando..." : cfg.button_label}
              </button>
            </form>
          )}

          {step === "code" && (
            <form onSubmit={(e) => void submitCode(e)} className="mt-5 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[13px] font-semibold">Código de verificação</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Código de 6 dígitos"
                  inputMode="numeric"
                  className="h-12 w-full rounded-full border border-black/15 bg-white px-4 text-center text-[18px] tracking-[6px] outline-none focus:border-black/40"
                />
              </label>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="h-12 w-full rounded-full text-[14px] font-semibold text-white disabled:opacity-50"
                style={{ background: primary }}
              >
                {busy ? "Verificando..." : "Confirmar identidade"}
              </button>
              <button type="button" onClick={() => { setStep("identify"); setCode(""); setMessage(null); }} className="w-full text-[13px] text-black/50 underline">
                Voltar
              </button>
            </form>
          )}

          {message && <p className="mt-4 rounded-lg bg-black/[0.04] px-3 py-2.5 text-[13px] leading-relaxed text-black/70">{message}</p>}

          {step === "result" && result && (
            <div className="mt-6 space-y-6">
              {result.orders.length === 0 && <p className="text-[14px] text-black/60">Nenhum pedido encontrado para os dados informados.</p>}
              {result.orders.map((order) => (
                <section key={order.order_number} className="rounded-xl border border-black/10 p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-semibold">{order.product_title}</p>
                      <p className="text-[12px] text-black/50">
                        Pedido {order.order_number} · {new Date(order.created_at).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    <span className="text-[14px] font-semibold">{Number(order.total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
                  </div>
                  {!order.view.paid && <p className="text-[13px] text-black/60">Este pedido ainda aguarda a confirmação do pagamento.</p>}
                  {order.view.paid && (
                    <ol className="space-y-2.5">
                      {order.steps.map((s, i) => {
                        const done = i <= order.view.stepIndex;
                        const current = i === order.view.stepIndex;
                        return (
                          <li key={s.key} className="flex items-center gap-2.5 text-[13px]">
                            <span
                              className={`flex size-5 items-center justify-center rounded-full border text-[10px] ${done ? "border-transparent text-white" : "border-black/20 text-black/30"}`}
                              style={done ? { background: primary } : undefined}
                            >
                              {done ? "✓" : i + 1}
                            </span>
                            <span className={done ? (current ? "font-semibold" : "text-black/70") : "text-black/40"}>{s.label}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  {order.view.paid && (
                    <div className="mt-4 rounded-lg bg-black/[0.03] px-3 py-2.5 text-[12px] leading-relaxed text-black/70">
                      {order.view.available ? (
                        <>
                          {order.view.tracking_code && <p><strong>Código de rastreamento:</strong> {order.view.tracking_code}</p>}
                          {order.view.carrier && <p><strong>Transportadora:</strong> {order.view.carrier}</p>}
                          {order.view.last_update && <p><strong>Última atualização:</strong> {new Date(order.view.last_update).toLocaleString("pt-BR")}</p>}
                        </>
                      ) : (
                        <p>O rastreamento deste pedido ainda não está disponível ou aguarda atualização da transportadora.</p>
                      )}
                    </div>
                  )}
                </section>
              ))}
              <button type="button" onClick={() => { setStep("identify"); setIdentifier(""); setCode(""); setResult(null); }} className="w-full text-[13px] text-black/50 underline">
                Fazer outra consulta
              </button>
            </div>
          )}

          {step !== "result" && (
            <p className="mt-5 flex items-start gap-2 text-[12px] leading-relaxed text-black/50">
              <ShieldCheck size={15} className="mt-0.5 shrink-0" /> {cfg.security_note}
            </p>
          )}
        </div>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-[12px] text-black/40">
          <Truck size={14} /> Acompanhamento de entrega — {store.name}
        </p>
      </main>
      {page?.managed&&<StoreFooter store={store}/>}
    </div>
  );
}

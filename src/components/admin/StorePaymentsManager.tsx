import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Loader2, Plug, Plus, Pencil, Power, X, Search, CreditCard, ShieldCheck, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PAYMENT_PROVIDERS, providerSpec, type PaymentProviderId } from "@/lib/payments/catalog";
import { getStorePaymentSettings, saveStorePaymentSettings, testStoreGateway, activateStoreGateway, setStorePaymentsEnabled } from "@/lib/store-payments.functions";
import { filterGateways, gatewayManagementStatus, type GatewayMethod } from "@/lib/payments/management";
import { gatewayMethods, hasSafeActivation } from "@/lib/payments/activation";
import { AdminPixTestDialog } from "./AdminPixTestDialog";

type GatewayId = Exclude<PaymentProviderId, "none">;

export function StorePaymentsManager({ storeId, central = false }: { storeId: string; central?: boolean }) {
  const load = useServerFn(getStorePaymentSettings);
  const save = useServerFn(saveStorePaymentSettings);
  const test = useServerFn(testStoreGateway);
  const activate = useServerFn(activateStoreGateway);
  const toggle = useServerFn(setStorePaymentsEnabled);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["store-payments", storeId], queryFn: () => load({ data: { store_id: storeId } }) });
  const [provider, setProvider] = useState<GatewayId | null>(null);
  const [pixTestProvider, setPixTestProvider] = useState<GatewayId | null>(null);
  const [adding, setAdding] = useState(false);
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [publicData, setPublicData] = useState<Record<string, string>>({});
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [results, setResults] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [search, setSearch] = useState("");
  useEffect(() => { setProvider(null); setPixTestProvider(null); setAdding(false); setSecrets({}); setResults({}); }, [storeId]);
  const gateways = data?.gateways ?? [];
  const available = PAYMENT_PROVIDERS.filter((item) => item.supportsPix && !gateways.some((g) => g.provider === item.id));
  const saved = gateways.find((g) => g.provider === provider);
  const spec = providerSpec(provider ?? "none");
  const hookPath = provider === "laranjinha" ? `/api/public/webhooks/laranjinha?store_id=${encodeURIComponent(storeId)}` : provider && !["mercadopago", "asaas"].includes(provider) ? `/api/public/webhooks/${provider}` : "/api/public/pagamentos/webhook";
  const webhookUrl = typeof window === "undefined" ? hookPath : `${window.location.origin}${hookPath}`;

  function openEditor(id: GatewayId, isNew = false) {
    const row = gateways.find((g) => g.provider === id);
    setProvider(id); setAdding(isNew); setEnvironment(row?.environment === "production" ? "production" : "sandbox");
    setPublicData(row?.public_data ?? {}); setSecrets({}); setEditing({}); setCopied(false);
  }
  useEffect(() => {
    const navigate = (event: Event) => {
      if (!(event instanceof CustomEvent) || busy !== null) return;
      const match = PAYMENT_PROVIDERS.find((item) => item.id === event.detail && item.supportsPix);
      if (!match) return;
      if (provider && (Object.keys(secrets).length || Object.keys(editing).length) && !window.confirm("Abrir outro gateway e descartar as alterações de credenciais ainda não salvas?")) return;
      openEditor(match.id as GatewayId, !gateways.some((gateway) => gateway.provider === match.id));
    };
    window.addEventListener("settings-search-payment", navigate);
    return () => window.removeEventListener("settings-search-payment", navigate);
  }, [gateways, provider, busy, secrets, editing]);
  async function action(key: string, run: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setBusy(key);
    try {
      const result = await run();
      if (!result.ok) { toast.error(result.error ?? "Não foi possível concluir."); return false; }
      toast.success(success); await refetch(); return true;
    } catch { toast.error("Não foi possível concluir. A configuração anterior foi mantida."); return false; }
    finally { setBusy(null); }
  }
  async function handleSave() {
    if (!provider) return;
    const done = await action("save", () => save({ data: { store_id: storeId, provider, environment, public_data: publicData, secret_data: secrets } }), "Credenciais salvas.");
    if (done) { setProvider(null); setAdding(false); setSecrets({}); }
  }
  async function handleTest(id: GatewayId) {
    setBusy(`test:${id}`);
    try {
      const result = await test({ data: { store_id: storeId, provider: id } });
      setResults((current) => ({ ...current, [id]: { ok: result.ok, text: result.ok ? "Conexão confirmada." : result.error } }));
    } catch { setResults((current) => ({ ...current, [id]: { ok: false, text: "Erro de comunicação. Tente novamente." } })); }
    finally { await refetch(); setBusy(null); }
  }

  return (
    <section className={central ? "mx-auto w-full max-w-5xl p-4 lg:p-8" : "mt-3 rounded-xl bg-card p-4 shadow-card-soft"}>
      {pixTestProvider && <AdminPixTestDialog key={`${storeId}:${pixTestProvider}`} storeId={storeId} provider={pixTestProvider} onClose={() => setPixTestProvider(null)} />}
      <div className="flex flex-wrap items-center gap-2"><Plug size={20} className="text-primary" /><h2 className={central ? "text-xl font-semibold" : "text-[15px] font-extrabold"}>{central ? "Gateways de pagamento" : "Checkout e Pagamentos"}</h2>{central && <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground"><ShieldCheck size={14}/>Acesso administrativo</span>}</div>
      {isLoading ? <div className="grid min-h-[120px] place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div> : error ? <p role="alert" className="mt-3 text-sm text-destructive">Não foi possível carregar os gateways. <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar novamente</Button></p> : (
        <div className="mt-4 space-y-4">
          {central ? <>
            <div className="border-b border-border pb-4 text-sm text-muted-foreground"><p>Checkout 1 e Checkout 2 compartilham os provedores desta loja.</p><p className="mt-1">Pix: <strong className="text-foreground">{providerSpec(data?.provider ?? "none").name}</strong> · Cartão: <strong className="text-foreground">{providerSpec(data?.card_provider ?? "none").name}</strong> · Pagamentos {data?.enabled ? "habilitados" : "desabilitados"}</p></div>
            <div className="flex flex-wrap items-center gap-3"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 text-muted-foreground" size={17}/><input type="search" name="gateway-search" autoComplete="off" autoCorrect="off" spellCheck={false} data-lpignore="true" data-1p-ignore data-form-type="other" aria-label="Pesquisar gateway ou integração" placeholder="Pesquisar gateway ou integração..." value={search} onChange={e=>setSearch(e.target.value)} className="h-11 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm"/></div><Button variant="outline" disabled={busy !== null || available.length === 0} onClick={()=>{const first=available[0];if(first)openEditor(first.id as GatewayId,true);}}><Plus size={15}/>Adicionar gateway</Button></div>
            {(["pix", "card"] as GatewayMethod[]).map(method=><div key={method} className="space-y-3"><h3 className="flex items-center gap-2 pt-3 font-semibold">{method==="pix"?<Plug size={17}/>:<CreditCard size={17}/>}Gateways {method==="pix"?"Pix":"de cartão"}</h3><div className="grid gap-3 xl:grid-cols-2">{filterGateways(method,search).map(item=>{
              const row=gateways.find(g=>g.provider===item.id);const selected=(method==="pix"?data?.provider:data?.card_provider)===item.id;const result=results[item.id] ?? (row?.validation ? { ok: row.validation.ok, text: row.validation.ok ? "Conexão confirmada e validação salva." : row.validation.reason ?? "O último teste falhou." } : undefined);
              const status=gatewayManagementStatus({implemented:item.implemented,configured:row?.configured??false,selected,enabled:!!data?.enabled&&(method==="pix"||!!data?.card_enabled),testing:busy===`test:${item.id}`});
              const active = status === "Ativo";
              const activationBlock = row ? (gatewayMethods(item.id).includes(method) ? row.activation_block : `${item.name} não suporta ${method === "pix" ? "Pix" : "cartão"} nesta plataforma.`) : null;
              const laranjinhaVerified = item.id !== "laranjinha" || (busy !== `test:${item.id}` && !!row?.validation?.ok && !row.activation_block && !!result?.ok);
              const connected = !active && (row?.configured ?? false) && laranjinhaVerified;
              const failed = !!result && !result.ok;
              const laranjinhaBadge = item.id === "laranjinha" && !active && busy !== `test:${item.id}` ? failed ? "Falha na conexão" : row?.configured && !connected ? "Credenciais salvas" : null : null;
              return (
                <article aria-label={`${item.name} ${method}`} key={item.id} className={`gw-card${active ? " gw-card--active" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="gw-card-name">{item.name}</h4>
                    <span className={`gw-badge${active ? " gw-badge--active" : connected ? " gw-badge--connected" : ""}`}>
                      {(active || connected) && <Check size={12} strokeWidth={3} />}
                      {failed && !active && <span className="gw-dot-error" role="img" aria-label="Problema na conexão" />}
                      {laranjinhaBadge ?? (active ? "Ativo" : connected ? "Conectado" : status)}
                    </span>
                  </div>
                  <dl className="gw-card-details">
                    <div>Método: {method === "pix" ? "Pix" : "Cartão de crédito"}</div>
                    <div>Integração: {item.implemented ? "Adaptador implementado" : "Referência no cadastro; sem adaptador de cobrança"}</div>
                    <div>Conexão: {row?.validation ? `Último teste salvo em ${new Date(row.validation.checked_at).toLocaleString("pt-BR")}` : result ? (result.ok ? "Consulta confirmada nesta sessão" : "Consulta não confirmada") : "Não testada"}</div>
                    <div>Ambiente: {row ? (providerSpec(item.id).singleEnvironment ? "Único (sem teste separado)" : row.environment === "production" ? "Produção" : "Teste") : "Não configurado"}</div>
                    {selected && <div className="gw-card-selected">Provedor selecionado para {method === "pix" ? "Pix" : "cartão"}{!data?.enabled ? " · pagamentos desabilitados" : ""}</div>}
                  </dl>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!row ? (
                      <Button size="sm" className="gw-btn gw-btn--connect" disabled={busy !== null || !item.implemented} onClick={() => openEditor(item.id, true)}><Plug size={13} />Conectar</Button>
                    ) : (
                      <Button variant="outline" size="sm" className="gw-btn" disabled={busy !== null || !item.implemented} onClick={() => openEditor(item.id, false)}><Pencil size={13} />Configurações</Button>
                    )}
                    <Button variant="outline" size="sm" className="gw-btn" disabled={busy !== null || !item.implemented || !row?.configured} onClick={() => void handleTest(item.id)}>{busy === `test:${item.id}` ? <Loader2 className="animate-spin" size={13} /> : <Plug size={13} />}Testar conexão</Button>
                    {method === "pix" && <Button variant="outline" size="sm" className="gw-btn" disabled={busy !== null || !item.implemented || !row?.configured} onClick={() => setPixTestProvider(item.id)}><QrCode size={13} />Testar Pix</Button>}
                    {!active && row && <Button variant="outline" size="sm" className="gw-btn" disabled={busy !== null || !!activationBlock || !item.implemented} title={activationBlock ?? "Ativar com registro seguro da troca"} onClick={() => { if (window.confirm(`Ativar ${item.name} para novas cobranças ${method === "pix" ? "Pix" : "de cartão"} desta loja? Isso habilita pagamentos reais. Pedidos existentes manterão seu gateway original.`)) void action(`activate:${method}:${item.id}`, () => activate({ data: { store_id: storeId, provider: item.id, method } }), `${item.name} ativado para novas cobranças ${method === "pix" ? "Pix" : "de cartão"}.`); }}><Power size={13} />Ativar para novas cobranças</Button>}
                  </div>
                  {!active && activationBlock && <p role="status" className="gw-result">{activationBlock}</p>}
                  {result && <p role="status" className={`gw-result ${result.ok ? "gw-result--ok" : "gw-result--error"}`}>{result.text}{result.ok ? " Nenhuma cobrança criada. Não comprova aprovação de transações." : ""}</p>}
                </article>
              );
            })}</div>{filterGateways(method,search).length===0&&<p className="py-4 text-sm text-muted-foreground">Nenhum gateway encontrado nesta categoria.</p>}</div>)}
            {data?.history && data.history.length > 0 && <div className="border-t border-border pt-4"><h3 className="text-sm font-semibold">Histórico de ativação</h3><ul className="mt-2 space-y-2 text-xs text-muted-foreground">{data.history.map(entry => <li key={entry.id}>{new Date(entry.changed_at).toLocaleString("pt-BR")} · {entry.method === "pix" ? "Pix" : "Cartão"}: {providerSpec(entry.previous_provider).name} → {providerSpec(entry.provider).name}</li>)}</ul></div>}
          </> : <>
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <label htmlFor={`payments-${storeId}`} className="text-[12.5px] font-bold">Pagamentos ativos nesta loja</label>
            <Switch id={`payments-${storeId}`} checked={data?.enabled ?? false} disabled={busy !== null} onCheckedChange={(enabled) => action("toggle", () => toggle({ data: { store_id: storeId, enabled } }), enabled ? "Pagamentos ativados." : "Pagamentos desativados.")} />
          </div>
          <h3 className="text-[13px] font-extrabold">Gateways de pagamento</h3>
          {gateways.length === 0 && <p className="text-xs text-muted-foreground">Nenhum gateway cadastrado.</p>}
          <div className="space-y-2">
            {gateways.map((gateway) => {
              const active = data?.provider === gateway.provider && data?.enabled;
              const id = gateway.provider as GatewayId;
              const result = results[id];
              return <article key={id} aria-label={providerSpec(id).name} className={`rounded-lg border p-3 ${active ? "border-primary bg-primary/5" : "border-border"}`}>
                <div className="flex items-center justify-between gap-2"><h4 className="text-[13px] font-extrabold">{providerSpec(id).name}</h4><span className={`flex items-center gap-1 text-[10px] font-extrabold ${active ? "text-primary" : "text-muted-foreground"}`}>{active && <Check size={13} />}{active ? "ATIVO" : "INATIVO"}</span></div>
                <p className="mt-1 text-[11px] text-muted-foreground">Credenciais: {gateway.configured ? "salvas" : "configuração incompleta"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!active && <Button size="sm" disabled={busy !== null || !gateway.configured || (hasSafeActivation(id) && !!gateway.activation_block)} onClick={() => { if (window.confirm("Ativar pagamentos Pix reais nesta loja para novos pedidos?")) void action(`activate:${id}`, () => activate({ data: { store_id: storeId, provider: id, method: "pix" } }), `${providerSpec(id).name} ativado para novos pedidos PIX.`); }}><Power size={13} />{busy === `activate:${id}` ? <Loader2 size={13} className="animate-spin" /> : "Ativar"}</Button>}
                  <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => handleTest(id)}>{busy === `test:${id}` ? <Loader2 size={13} className="animate-spin" /> : <Plug size={13} />}Testar conexão</Button>
                  <Button variant="outline" size="sm" disabled={busy !== null || !gateway.configured} onClick={() => setPixTestProvider(id)}><QrCode size={13} />Testar Pix</Button>
                  <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => openEditor(id)}><Pencil size={13} />Editar credenciais</Button>
                </div>
                {!active && hasSafeActivation(id) && gateway.activation_block && <p role="status" className="mt-2 text-xs text-muted-foreground">{gateway.activation_block}</p>}
                {result && <p role="status" className={`mt-2 text-xs ${result.ok ? "text-primary" : "text-destructive"}`}>{result.text}</p>}
              </article>;
            })}
          </div>
          {!provider && available.length > 0 && <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => { const first = available[0]; if (first) openEditor(first.id as GatewayId, true); }}><Plus size={14} />Adicionar gateway</Button>}
          </>}
          <Dialog open={!!provider} onOpenChange={(open) => { if (!open && busy === null) { setProvider(null); setSecrets({}); setAdding(false); } }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"><DialogTitle className="sr-only">Configurar gateway</DialogTitle>{provider && <div data-settings-gateway-editor className="space-y-3">
            <div className="flex items-center justify-between"><h3 className="text-[13px] font-extrabold">{adding ? "Adicionar gateway" : `Credenciais — ${spec.name}`}</h3></div>
            {adding && <label className="block text-xs font-bold">Gateway de pagamento<select aria-label="Gateway de pagamento" value={provider} onChange={(e) => openEditor(e.target.value as GatewayId, true)} className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-[13px]">{available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            {spec.docs && <p className="text-[11px] text-muted-foreground">Onde encontrar: {spec.docs}</p>}
            {!spec.singleEnvironment && <label className="block text-xs font-bold">Ambiente<select value={environment} onChange={(e) => setEnvironment(e.target.value as "sandbox" | "production")} className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-[13px]"><option value="sandbox">Teste (sandbox)</option><option value="production">Produção (cobranças reais)</option></select></label>}
            <div className="grid gap-2 sm:grid-cols-2">{spec.fields.map((field) => {
              const locked = field.secret && saved?.secrets_masked[field.key] && !editing[field.key];
              return <label key={field.key} className="block text-[11.5px] font-bold text-muted-foreground">{field.label}{field.required ? " *" : ""}
                {locked ? <div className="mt-1 flex items-center gap-2"><span className="flex h-11 min-w-0 flex-1 items-center rounded-lg border border-input bg-muted/40 px-3">••••••••••••••</span><Button variant="outline" size="sm" onClick={() => setEditing((current) => ({ ...current, [field.key]: true }))}>Alterar</Button></div> : <input type={field.secret ? "password" : "text"} autoComplete={field.secret ? "new-password" : "off"} data-lpignore="true" data-1p-ignore value={field.secret ? secrets[field.key] ?? "" : publicData[field.key] ?? ""} onChange={(e) => field.secret ? setSecrets((current) => ({ ...current, [field.key]: e.target.value })) : setPublicData((current) => ({ ...current, [field.key]: e.target.value }))} className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-[13px] font-normal text-foreground" />}
                {field.hint && <span className="mt-1 block text-[10.5px] font-normal">{field.hint}</span>}
              </label>;
            })}</div>
            {provider !== "crazypay" && provider !== "celestefy" && provider !== "lunarpay" && <div className="border-t border-border pt-3"><p className="text-[11.5px] font-bold">Aviso de pagamento (webhook)</p><p className="mt-1 break-all text-[11px] text-muted-foreground">{webhookUrl}</p><Button variant="outline" size="sm" className="mt-2" onClick={async () => { try { await navigator.clipboard.writeText(webhookUrl); setCopied(true); } catch { toast.error("Não foi possível copiar o endereço."); } }}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copiado" : "Copiar endereço"}</Button></div>}
            {central && (provider === data?.provider || provider === data?.card_provider) && <p className="text-xs text-muted-foreground">Atualização do provedor em uso bloqueada nesta etapa para preservar as cobranças existentes.</p>}
            <Button disabled={busy !== null || (central && (provider === data?.provider || provider === data?.card_provider))} onClick={handleSave}>{busy === "save" && <Loader2 size={14} className="animate-spin" />}Salvar credenciais</Button>
          </div>}</DialogContent></Dialog>
        </div>
      )}
    </section>
  );
}

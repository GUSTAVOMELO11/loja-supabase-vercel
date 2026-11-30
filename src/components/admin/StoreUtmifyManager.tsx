import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Check, CheckCircle2, ChevronDown, ChevronUp, CircleDot, Code2, Copy, KeyRound, Layers, Loader2, Plus, RefreshCw, Save, Send, ShoppingCart, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getStoreUtmify, listUtmifyLogs, resyncStoreUtmify, saveStoreUtmify, testStoreUtmify } from '@/lib/utmify.functions';
import { UtmifyProductPicker, UtmifyProductThumbnail, utmifyProductName } from './UtmifyProductPicker';
import './store-utmify.css';

const STATUS_LABEL: Record<string, string> = { waiting_payment: 'PIX gerado', paid: 'Pago', refunded: 'Reembolsado' };
const LOGS_STEP = 5;
type Settings = Awaited<ReturnType<typeof getStoreUtmify>>;
type Extra = { label: string; pixel_id: string; code: string; enabled: boolean; api_token: string; token_configured: boolean; clear_api_token: boolean; product_ids: string[] };

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return <label className="utmify-toggle"><input type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.target.checked)} /><span className="utmify-toggle-track" aria-hidden="true"><span /></span><span>{label}</span></label>;
}

function Pill({ tone = 'neutral', children }: { tone?: 'success' | 'neutral' | 'warning' | 'error'; children: ReactNode }) {
  return <span className="utmify-pill" data-tone={tone}>{tone === 'success' && <Check size={13} aria-hidden="true" />}{children}</span>;
}

/** Store changes unmount credentials and draft selections before loading another store. */
type ManagerProps = { storeId: string; productImages?: Record<string, string> | undefined };
export function StoreUtmifyManager({ storeId, productImages }: ManagerProps) {
  return <UtmifyManager key={storeId} storeId={storeId} productImages={productImages} />;
}

function UtmifyManager({ storeId, productImages }: ManagerProps) {
  const tokenId = useId();
  const load = useServerFn(getStoreUtmify);
  const save = useServerFn(saveStoreUtmify);
  const test = useServerFn(testStoreUtmify);
  const resync = useServerFn(resyncStoreUtmify);
  const logsFn = useServerFn(listUtmifyLogs);
  const settings = useQuery({ queryKey: ['admin-utmify', storeId], queryFn: () => load({ data: { store_id: storeId } }), refetchOnWindowFocus: false });
  const logs = useQuery({ queryKey: ['admin-utmify-logs', storeId], queryFn: () => logsFn({ data: { store_id: storeId } }) });
  const data = settings.data;
  const [enabled, setEnabled] = useState(false);
  const [token, setToken] = useState('');
  const [utmOn, setUtmOn] = useState(false);
  const [utmCode, setUtmCode] = useState('');
  const [pixelOn, setPixelOn] = useState(false);
  const [pixelCode, setPixelCode] = useState('');
  const [extras, setExtras] = useState<Extra[]>([]);
  const [primaryProducts, setPrimaryProducts] = useState<string[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [shown, setShown] = useState(LOGS_STEP);
  const dirty = useRef(false);

  function hydrate(value: Settings) {
    dirty.current = false;
    setEnabled(value.enabled); setToken(value.api_token ?? '');
    setUtmOn(value.utm_script_enabled); setUtmCode('');
    setPixelOn(value.pixel_enabled); setPixelCode('');
    setPrimaryProducts(value.primary_product_ids ?? []);
    setExtras((value.extra_pixels ?? []).map(extra => ({ ...extra, code: '', api_token: extra.api_token ?? '', clear_api_token: false, product_ids: extra.product_ids ?? [] })));
    setSelected(current => current !== null && current >= (value.extra_pixels?.length ?? 0) ? null : current);
  }

  useEffect(() => { if (data && !dirty.current) hydrate(data); }, [data]);

  function edit(change: () => void) { dirty.current = true; change(); }
  const patch = (index: number, values: Partial<Extra>) => edit(() => setExtras(current => current.map((extra, i) => i === index ? { ...extra, ...values } : extra)));
  async function run(kind: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(kind); setResult(null);
    try { await action(); } catch (error) { toast.error(error instanceof Error ? error.message : 'Erro inesperado.'); } finally { setBusy(''); }
  }
  async function copyToken(value: string) {
    try { await navigator.clipboard.writeText(value); toast.success('Credencial copiada.'); }
    catch { toast.error('Não foi possível copiar. Selecione o texto da credencial para copiar.'); }
  }
  function selectDashboard(index: number | null) { setSelected(index); setResult(null); }
  function addDashboard() {
    edit(() => setExtras(current => [...current, { label: `Dashboard ${current.length + 2}`, pixel_id: '', code: '', enabled: true, api_token: '', token_configured: false, clear_api_token: false, product_ids: [] }]));
    setSelected(extras.length); setResult(null);
  }
  function removeDashboard(index: number) {
    edit(() => setExtras(current => current.filter((_, i) => i !== index)));
    setSelected(current => current === index ? null : current !== null && current > index ? current - 1 : current);
    setResult(null);
  }

  const extra = selected === null ? undefined : extras[selected];
  const currentLabel = extra ? extra.label || `Dashboard ${(selected ?? 0) + 2}` : 'Dashboard principal';
  const currentToken = extra?.api_token ?? token;
  const savedExtra = extra ? data?.extra_pixels.find(value => value.pixel_id === extra.pixel_id) : undefined;
  const savedToken = extra ? savedExtra?.api_token ?? '' : data?.api_token ?? '';
  const tokenConfigured = extra ? extra.token_configured && !extra.clear_api_token : !!data?.token_configured;
  const tokenChanged = !!currentToken.trim() && currentToken.trim() !== savedToken.trim();
  const canTest = tokenConfigured && !tokenChanged && (extra ? !!extra.pixel_id && !extra.code.trim() : !pixelCode.trim());
  const active = !!(data?.enabled && data.token_configured);
  const pixelCount = (data?.pixel_enabled && data.pixel_id ? 1 : 0) + (data?.extra_pixels ?? []).filter(value => value.enabled && value.pixel_id).length;
  const products = (data?.products ?? []).map(product => ({ ...product, image: productImages?.[product.id] }));
  const allLogs = logs.data ?? [];

  const dashboardButton = (label: string, ids: string[], index: number | null, on: boolean, incomplete = false) => <button type="button" key={index ?? 'primary'} className="utmify-dashboard" aria-label={`Selecionar ${label}`} aria-pressed={selected === index} disabled={!!busy} onClick={() => selectDashboard(index)}>
    <span className="utmify-dashboard-heading"><span className="utmify-icon"><CircleDot size={20} aria-hidden="true" /></span><strong>{label}</strong><Pill tone={incomplete ? 'warning' : on ? 'success' : 'neutral'}>{incomplete ? 'Em configuração' : on ? 'Ativa' : 'Inativa'}</Pill></span>
    <span className="utmify-dashboard-products">{ids.length ? ids.slice(0, 2).map(id => <span key={id} className="utmify-nav-chip"><UtmifyProductThumbnail url={products.find(product => product.id === id)?.image} />{utmifyProductName(products.find(product => product.id === id)?.name ?? 'Produto indisponível').title}</span>) : <span className="utmify-nav-chip">Todos os produtos</span>}</span>
    <span className="utmify-dashboard-summary">{ids.length ? `${ids.length} ${ids.length === 1 ? 'produto vinculado' : 'produtos vinculados'}` : 'Recebe vendas de todo o catálogo'}<span>Editar</span></span>
  </button>;

  return <section className="utmify-panel" aria-label="Integração UTMify" aria-busy={!!busy}>
    <header className="utmify-header">
      <div className="utmify-title"><span className="utmify-icon"><BarChart3 size={23} aria-hidden="true" /></span><div><div className="utmify-title-line"><h2>Integração UTMify</h2><Pill tone={active ? 'success' : 'neutral'}>{active ? 'Integração ativa' : 'Integração inativa'}</Pill></div><p>Organize suas dashboards, pixels e produtos vinculados.</p></div></div>
      {data && !settings.isError && <button type="button" className="utmify-btn" disabled={!!busy || extras.length >= 20} onClick={addDashboard}><Plus size={17} aria-hidden="true" />Adicionar dashboard</button>}
    </header>
    {settings.isLoading ? <div className="utmify-loading" role="status"><Loader2 className="animate-spin" aria-hidden="true" />Carregando integração...</div> : settings.isError || !data ? <div className="utmify-feedback" role="alert"><p>Não foi possível carregar a integração UTMify.</p><button type="button" className="utmify-btn utmify-btn-outline" onClick={() => void settings.refetch()}>Tentar novamente</button></div> : <>
      <div className="utmify-metrics">
        {[{ title: 'Vendas', value: active ? 'Ativo' : 'Inativo', on: active, Icon: ShoppingCart }, { title: 'Credencial', value: data.token_configured ? 'Cadastrada' : 'Não configurada', on: data.token_configured, Icon: KeyRound }, { title: 'Script de UTMs', value: data.utm_script_enabled && data.utm_script_src ? 'Instalado' : 'Desligado', on: data.utm_script_enabled && !!data.utm_script_src, Icon: Code2 }, { title: 'Pixels instalados', value: String(pixelCount), on: pixelCount > 0, Icon: Layers }].map(metric => <div key={metric.title} className="utmify-metric"><span className="utmify-icon"><metric.Icon size={20} aria-hidden="true" /></span><div><span>{metric.title}</span><strong data-active={metric.on}>{metric.value}</strong></div></div>)}
      </div>

      <fieldset className="utmify-form" disabled={!!busy}>
        <legend className="utmify-sr-only">Configurações da UTMify</legend>
        <div className="utmify-global">
          <div className="utmify-global-heading"><span className="utmify-icon"><Code2 size={22} aria-hidden="true" /></span><div><h3>Script de UTMs global</h3><p>Um único script para Home, Produtos, Carrinho e Checkout. Configurado na dashboard principal.</p></div><Pill tone={data.utm_script_src ? 'success' : 'neutral'}>{data.utm_script_src ? 'Instalado' : 'Não configurado'}</Pill></div>
          <Toggle label="Ativar script de UTMs global" checked={utmOn} onChange={value => edit(() => setUtmOn(value))} />
          <textarea aria-label="Script de UTMs global" value={utmCode} onChange={event => edit(() => setUtmCode(event.target.value))} rows={2} maxLength={5000} placeholder={data.utm_script_src ? 'Instalado — cole novamente para substituir' : 'Cole o script de UTMs da UTMify'} className="utmify-code" />
        </div>
        <div className="utmify-master"><Toggle checked={enabled} onChange={value => edit(() => setEnabled(value))} label="Enviar vendas da loja" /><p>Controla o envio de vendas de todas as dashboards. “Pago” é enviado quando o gateway confirma o pagamento.</p></div>

        <div className="utmify-workspace">
          <nav className="utmify-dashboards" aria-label="Dashboards UTMify"><h3>Suas dashboards</h3><div className="utmify-dashboard-list">
            {dashboardButton('Dashboard principal', primaryProducts, null, enabled, !data.token_configured)}
            {extras.map((value, index) => dashboardButton(value.label || `Dashboard ${index + 2}`, value.product_ids, index, value.enabled, !value.pixel_id || !value.token_configured))}
          </div><p className="utmify-note">Cada dashboard usa sua própria credencial, pixel e seleção de produtos.</p></nav>

          <div className="utmify-editor">
            <header className="utmify-editor-heading"><div><span className="utmify-eyebrow">Configurar dashboard</span><h3>{currentLabel}</h3></div>{extra && selected !== null && <div className="utmify-extra-actions"><Toggle checked={extra.enabled} onChange={value => patch(selected, { enabled: value })} label="Ativar dashboard adicional" /><button type="button" className="utmify-btn utmify-btn-outline utmify-btn-icon utmify-btn-danger" aria-label={`Excluir ${currentLabel}`} onClick={() => removeDashboard(selected)}><Trash2 size={17} aria-hidden="true" /></button></div>}</header>
            {extra && selected !== null && <label className="utmify-field utmify-dashboard-label"><span>Nome da dashboard</span><input className="utmify-input" aria-label="Nome da dashboard" maxLength={80} value={extra.label} onChange={event => patch(selected, { label: event.target.value })} placeholder="Ex.: Campanhas Lava Louças" /></label>}
            <div className="utmify-fields">
              <section className="utmify-credentials" aria-label="Credencial e pixel"><h3>Credencial e pixel</h3>
                <div className="utmify-field"><label htmlFor={tokenId}>{extra ? 'Credencial de API da dashboard (x-api-token)' : 'Credencial de API (x-api-token)'}</label><span className="utmify-token-input"><input id={tokenId} className="utmify-input" type="text" autoComplete="off" spellCheck={false} maxLength={300} value={currentToken} onChange={event => extra && selected !== null ? patch(selected, { api_token: event.target.value, clear_api_token: false }) : edit(() => setToken(event.target.value))} placeholder="Cole a credencial desta dashboard" /><button type="button" className="utmify-copy" aria-label="Copiar credencial" disabled={!currentToken} onClick={() => void copyToken(currentToken)}><Copy size={17} aria-hidden="true" /></button></span></div>
                <div className="utmify-credential-state"><Pill tone={extra?.clear_api_token ? 'warning' : tokenChanged ? 'warning' : tokenConfigured ? 'success' : 'neutral'}>{extra?.clear_api_token ? 'Credencial será removida ao salvar' : tokenChanged ? 'Alteração não salva' : tokenConfigured ? 'Credencial salva' : 'Sem credencial salva'}</Pill>{!currentToken && tokenConfigured && <small>Campo vazio mantém a credencial salva.</small>}</div>
                <div className="utmify-pixel-field"><div className="utmify-section-heading"><h4>Pixel desta dashboard</h4><Pill tone={(extra?.pixel_id || (!extra && data.pixel_id)) ? 'success' : 'neutral'}>{extra?.pixel_id || (!extra && data.pixel_id) ? 'Instalado' : 'Não configurado'}</Pill></div>
                  {!extra && <Toggle checked={pixelOn} onChange={value => edit(() => setPixelOn(value))} label="Ativar pixel da dashboard principal" />}
                  {(extra?.pixel_id || (!extra && data.pixel_id)) && <span className="utmify-pixel-id">ID: {extra?.pixel_id ?? data.pixel_id}</span>}
                  <textarea aria-label="Código do pixel desta dashboard" className="utmify-code" rows={3} maxLength={5000} value={extra?.code ?? pixelCode} onChange={event => extra && selected !== null ? patch(selected, { code: event.target.value }) : edit(() => setPixelCode(event.target.value))} placeholder={extra?.pixel_id || (!extra && data.pixel_script_src) ? 'Pixel instalado — cole novamente para substituir' : 'Cole o código do pixel da UTMify'} />
                </div>
                {extra?.token_configured && selected !== null && <button type="button" className="utmify-text-button" onClick={() => patch(selected, { api_token: extra.clear_api_token ? savedExtra?.api_token ?? '' : '', clear_api_token: !extra.clear_api_token })}>{extra.clear_api_token ? 'Manter credencial' : 'Remover credencial'}</button>}
              </section>
              <UtmifyProductPicker key={selected === null ? 'primary' : `extra-${selected}`} products={products} value={extra?.product_ids ?? primaryProducts} onChange={ids => extra && selected !== null ? patch(selected, { product_ids: ids }) : edit(() => setPrimaryProducts(ids))} />
            </div>
          </div>
        </div>
      </fieldset>

      {result && <div className="utmify-feedback" data-tone={result.ok ? 'success' : 'error'} role={result.ok ? 'status' : 'alert'}>{result.ok && <CheckCircle2 size={18} aria-hidden="true" />}<p>{result.message}</p></div>}
      <section className="utmify-history" aria-labelledby="utmify-history-title"><header className="utmify-section-heading"><h3 id="utmify-history-title">Últimos envios</h3><span>{Math.min(shown, allLogs.length)} de {allLogs.length}</span></header>
        {logs.isLoading ? <p className="utmify-empty" role="status">Carregando envios...</p> : logs.isError ? <div className="utmify-empty" role="alert">Não foi possível carregar os envios. <button type="button" className="utmify-text-button" onClick={() => void logs.refetch()}>Tentar novamente</button></div> : !allLogs.length ? <p className="utmify-empty">Nenhum envio ainda.</p> : <>
          <div className="utmify-log-table"><div className="utmify-log-head" aria-hidden="true"><span>Dashboard</span><span>Pedido</span><span>Status</span><span>Data e hora</span></div><ul aria-label="Histórico de envios">
            {allLogs.slice(0, shown).map(log => <li key={log.id} className="utmify-log-row"><strong>{log.destination_label || 'Dashboard principal'}</strong><span className="utmify-log-order">{log.order_number || 'Sem pedido'}{log.test_mode && <Pill>Teste</Pill>}</span><span><Pill tone={!log.ok ? 'error' : log.status === 'waiting_payment' ? 'warning' : 'success'}>{log.ok ? STATUS_LABEL[log.status] ?? log.status : 'Falhou'}</Pill>{!log.ok && <small className="utmify-log-event">Evento: {STATUS_LABEL[log.status] ?? log.status}</small>}</span><time dateTime={log.created_at}>{new Date(log.created_at).toLocaleString('pt-BR')}</time>{log.error && <details className="utmify-log-error"><summary>Ver erro{log.http_status ? ` (HTTP ${log.http_status})` : ''}</summary><p>{log.error}</p></details>}</li>)}
          </ul></div>
          <div className="utmify-history-actions">{shown > LOGS_STEP && <button type="button" className="utmify-btn utmify-btn-outline utmify-btn-sm" onClick={() => setShown(LOGS_STEP)}>Mostrar menos<ChevronUp size={15} aria-hidden="true" /></button>}{shown < allLogs.length && <button type="button" className="utmify-btn utmify-btn-outline utmify-btn-sm" onClick={() => setShown(count => count + LOGS_STEP)}>Ver mais (+5)<ChevronDown size={15} aria-hidden="true" /></button>}</div>
        </>}
      </section>

      <footer className="utmify-actions">
        <button type="button" className="utmify-btn" disabled={!!busy} onClick={() => void run('save', async () => {
          const response = await save({ data: { store_id: storeId, enabled, api_token: token.trim(), utm_script_enabled: utmOn, utm_script_code: utmCode, pixel_enabled: pixelOn, pixel_code: pixelCode, primary_product_ids: primaryProducts, extra_pixels: extras } });
          if (!response.ok) { toast.error(response.error); return; }
          toast.success('Integração UTMify salva.');
          const fresh = await settings.refetch();
          if (fresh?.data && !fresh.isError) hydrate(fresh.data);
        })}>{busy === 'save' ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}Salvar</button>
        <button type="button" className="utmify-btn utmify-btn-outline" disabled={!!busy || !canTest} title={!canTest ? 'Salve a credencial e o pixel antes de testar esta dashboard.' : undefined} onClick={() => void run('test', async () => { setResult(await test({ data: { store_id: storeId, ...(extra ? { pixel_id: extra.pixel_id } : {}) } })); await logs.refetch(); })}>{busy === 'test' ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}Testar sem venda real</button>
        <button type="button" className="utmify-btn utmify-btn-outline" disabled={!!busy} onClick={() => void run('resync', async () => { const response = await resync({ data: { store_id: storeId } }); toast.success(`${response.count} pedido(s) reenviado(s).`); await logs.refetch(); })}>{busy === 'resync' ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={17} aria-hidden="true" />}Reenviar pendentes (7 dias)</button>
      </footer>
    </>}
  </section>;
}

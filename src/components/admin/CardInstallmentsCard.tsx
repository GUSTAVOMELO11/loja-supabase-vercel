import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CreditCard, Info, Loader2, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { StoreDraft } from "@/components/admin/StorePageManager";
import type { ProductOption } from "@/components/admin/DiscountsCenter";
import { getProductBySlug } from "@/lib/store.functions";
import { CARD_PROVIDERS, CARD_PROVIDER_MAX_INSTALLMENTS, cardProviderReady, conditionInstallment, resolvePaymentMethods } from "@/lib/payment-methods";
import { CARD_INSTALLMENTS_MAX, activeCardInstallments, missingInstallmentRates, type CardInstallments, type StoreDiscounts } from "@/lib/store-discounts";

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const rateLabel = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "1,99" / "2.5" → 1.99 / 2.5 (0–100, 2 casas). Vazio ou inválido = null. */
function parseRate(v: string): number | null {
  const t = v.trim().replace("%", "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

const MODE_LABEL: Record<CardInstallments["rate_mode"], { name: string; unit: string; help: string }> = {
  monthly: { name: "Juros mensais (tabela Price)", unit: "% a.m.", help: "Taxa mensal composta: a parcela é calculada pela tabela Price." },
  total: { name: "Acréscimo total sobre o preço", unit: "% total", help: "Percentual somado uma única vez ao preço e dividido pelas parcelas." },
};

function summary(c: CardInstallments | null, fallback: { max: number; free: number }) {
  const freeLabel = (n: number) => n > 0 ? `${n}x sem juros` : "taxas configuráveis desde 1x";
  return c ? `Ativo · até ${c.max}x, ${freeLabel(c.free)}` : `Desativado · vale Pagamentos (até ${fallback.max}x, ${freeLabel(fallback.free)})`;
}

type Props = { draft: StoreDraft; published: StoreDraft | null; products: ProductOption[]; onSave: (discounts: StoreDiscounts) => void };

/** Parcelamento global no cartão: edita só `home.discounts.card_installments` no rascunho. */
export function CardInstallmentsCard({ draft, published, products, onSave }: Props) {
  const pm = useMemo(() => resolvePaymentMethods(draft.checkout?.payment_methods), [draft.checkout?.payment_methods]);
  const providerName = CARD_PROVIDERS.find((p) => p.id === pm.card.provider)?.name ?? "Nenhum";
  const ready = cardProviderReady(pm);
  const limit = CARD_PROVIDER_MAX_INSTALLMENTS[pm.card.provider] ?? CARD_INSTALLMENTS_MAX;

  const current = draft.home?.discounts?.card_installments;
  const [enabled, setEnabled] = useState(current?.enabled === true);
  const [max, setMax] = useState(Math.min(current?.max ?? pm.card.max_installments, CARD_INSTALLMENTS_MAX));
  const [free, setFree] = useState(Math.min(current?.free ?? pm.card.free_installments, current?.max ?? pm.card.max_installments));
  const [mode, setMode] = useState<CardInstallments["rate_mode"]>(current?.rate_mode ?? "monthly");
  const [texts, setTexts] = useState<string[]>(() => Array.from({ length: CARD_INSTALLMENTS_MAX }, (_, i) => {
    const r = current?.rates?.[i];
    return typeof r === "number" ? String(r).replace(".", ",") : "";
  }));

  const config: CardInstallments = { enabled, max, free, rate_mode: mode, rates: texts.map((t, i) => (i < free ? null : parseRate(t))) };
  const missing = missingInstallmentRates(config);
  const blocked = enabled && missing.length > 0;
  const overLimit = max > limit;
  const baseline = current ? JSON.stringify({ ...current, rates: Array.from({ length: CARD_INSTALLMENTS_MAX }, (_, i) => (i < current.free ? null : current.rates[i] ?? null)) }) : null;
  const dirty = baseline !== JSON.stringify(config) && (current !== undefined || enabled || texts.some((t) => t.trim()));

  const choices = useMemo(() => products.filter((p) => p.active !== false), [products]);
  const [slug, setSlug] = useState(choices[0]?.slug ?? "");
  const fetchProduct = useServerFn(getProductBySlug);
  const productQuery = useQuery({ queryKey: ["discounts-preview-product", slug], enabled: !!slug, staleTime: 60_000, queryFn: () => fetchProduct({ data: { slug } }) });
  const priceCents = productQuery.data ? Math.round(Number(productQuery.data.price) * 100) : null;

  const rows = Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    const isFree = n <= free;
    const rate = isFree ? 0 : config.rates[i];
    const calc = priceCents && rate !== null && rate !== undefined ? conditionInstallment(priceCents, n, rate, mode) : null;
    return { n, isFree, rate, calc };
  });

  function changeMax(v: number) { setMax(v); if (free > v) setFree(v); }
  function setRate(i: number, v: string) { setTexts((t) => t.map((x, k) => (k === i ? v.replace(/[^0-9.,]/g, "").slice(0, 6) : x))); }

  function save() {
    if (blocked) { toast.error(`Informe a taxa de juros para ${missing.map((n) => `${n}x`).join(", ")}.`); return; }
    if (enabled && overLimit) { toast.error(`O gateway de cartão aceita no máximo ${limit}x.`); return; }
    onSave({ ...(draft.home?.discounts ?? {}), card_installments: config });
    toast.success("Parcelamento salvo no rascunho. Clique em Publicar para aplicar na loja.");
  }

  const unit = MODE_LABEL[mode].unit;

  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-5">
        <h2 className="flex items-center gap-2 text-[18px] font-bold"><CreditCard size={20} className="text-fonts-wine" />Parcelamento no cartão</h2>
        {dirty && <span className="rounded-full bg-fonts-wine-soft px-2.5 py-1 text-[11px] font-semibold text-fonts-wine">Alterações não salvas</span>}
      </div>

      <div className="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div><Label htmlFor="card-inst-on" className="text-[15px] font-bold">Ativar parcelamento no cartão</Label><p className="mt-0.5 text-[13px] text-muted-foreground">Desativado: vale o parcelamento configurado em Pagamentos.</p></div>
            <Switch id="card-inst-on" checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="text-[14px] font-bold">Número máximo de parcelas</Label>
              <Select value={String(max)} onValueChange={(v) => changeMax(Number(v))}>
                <SelectTrigger aria-label="Número máximo de parcelas" className="mt-2 h-11 rounded-lg"><SelectValue /></SelectTrigger>
                <SelectContent>{Array.from({ length: limit }, (_, i) => i + 1).map((n) => <SelectItem key={n} value={String(n)}>Até {n}x</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[14px] font-bold">Parcelamento sem juros até</Label>
              <Select value={String(free)} onValueChange={(v) => setFree(Number(v))}>
                <SelectTrigger aria-label="Parcelamento sem juros até" className="mt-2 h-11 rounded-lg"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="0">Nenhuma</SelectItem>{Array.from({ length: max }, (_, i) => i + 1).map((n) => <SelectItem key={n} value={String(n)}>{n}x sem juros</SelectItem>)}</SelectContent>
              </Select>
              <p className="mt-1.5 text-[12.5px] text-muted-foreground">Escolha Nenhuma para editar a taxa de todas as parcelas, incluindo 1x. Use 0 para uma opção sem juros.</p>
            </div>
          </div>

          <div>
            <Label className="text-[14px] font-bold">Modelo da taxa de juros</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as CardInstallments["rate_mode"])}>
              <SelectTrigger aria-label="Modelo da taxa de juros" className="mt-2 h-11 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(MODE_LABEL) as CardInstallments["rate_mode"][]).map((m) => <SelectItem key={m} value={m}>{MODE_LABEL[m].name} ({MODE_LABEL[m].unit})</SelectItem>)}</SelectContent>
            </Select>
            <p className="mt-1.5 text-[12.5px] text-muted-foreground">{MODE_LABEL[mode].help}</p>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-[13px] text-muted-foreground">
            <p className="flex items-start gap-2"><Info size={15} className="mt-0.5 shrink-0" />Estas taxas são os juros cobrados do cliente — não a taxa que a adquirente cobra de você. Nenhuma taxa é preenchida automaticamente.</p>
          </div>

          <div className={`rounded-lg border px-4 py-3 text-[13px] ${ready && pm.card.enabled ? "border-border bg-muted/40 text-muted-foreground" : "border-warning/40 bg-warning/10 text-foreground"}`}>
            {!pm.card.enabled ? (
              <p className="flex items-start gap-2"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-warning" />O cartão está desativado em Pagamentos: os clientes não verão parcelamento enquanto ele estiver desligado.</p>
            ) : !ready ? (
              <p className="flex items-start gap-2"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-warning" />Nenhum gateway de cartão pronto para cobrar. O pagamento com cartão continua indisponível até um gateway ser ativado em Integrações.</p>
            ) : (
              <p className="flex items-start gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-fonts-wine" />{providerName}: aceita de 1x a {limit}x. Os juros são repassados cobrando do cliente o valor total com juros, recalculado e conferido no servidor.</p>
            )}
            {overLimit && <p className="mt-2 font-medium text-destructive">O máximo escolhido ({max}x) passa do limite do gateway ({limit}x); só até {limit}x será oferecido.</p>}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-[15px] font-bold">Taxas e pré-visualização</h3>
            <p className="mt-0.5 text-[13px] text-muted-foreground">Calculado com o preço real do produto escolhido. Só simulação: não altera preços nem cobranças.</p>
          </div>
          {choices.length ? (
            <Select value={slug} onValueChange={setSlug}>
              <SelectTrigger aria-label="Produto da pré-visualização do parcelamento" className="h-11 rounded-lg"><SelectValue placeholder="Escolha um produto" /></SelectTrigger>
              <SelectContent>{choices.map((p) => <SelectItem key={p.id} value={p.slug}>{p.title}</SelectItem>)}</SelectContent>
            </Select>
          ) : <p className="text-[13px] text-muted-foreground">Nenhum produto ativo nesta loja.</p>}

          {productQuery.isLoading ? <div className="grid h-24 place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div> : priceCents !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-fonts-wine-soft px-4 py-3">
              <span className="text-[14px] font-semibold">Preço à vista</span>
              <span className="text-[18px] font-bold text-fonts-wine">{brl(priceCents)}</span>
              <span className="w-full text-[12.5px] text-muted-foreground">{free > 0 ? `Até ${free}x sem juros${max > free ? ` · taxas de ${free + 1}x a ${max}x` : ""}` : `Taxas configuráveis de 1x a ${max}x`}</span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-border">
            <div className="grid grid-cols-[44px_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 bg-muted/50 px-3 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Parc.</span><span>Taxa</span><span className="text-right">Parcela</span><span className="text-right">Total</span>
            </div>
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.n} className="grid grid-cols-[44px_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 px-3 py-2 text-[13px]">
                  <span className="font-bold">{r.n}x</span>
                  {r.isFree ? (
                    <span><span className="rounded-full bg-success/15 px-2 py-0.5 text-[11.5px] font-semibold text-success">Sem juros</span></span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <Input inputMode="decimal" aria-label={`Taxa de juros em ${r.n}x`} placeholder="0,00" value={texts[r.n - 1]} onChange={(e) => setRate(r.n - 1, e.target.value)}
                        aria-invalid={enabled && missing.includes(r.n)} className="h-8 w-[72px] rounded-md px-2 text-[13px]" />
                      <span className="whitespace-nowrap text-[11px] text-muted-foreground">{unit}</span>
                    </span>
                  )}
                  <span className="text-right font-semibold">{r.calc ? brl(r.calc.installmentCents) : "—"}</span>
                  <span className="text-right text-muted-foreground">{r.calc ? brl(r.calc.totalCents) : "—"}</span>
                </li>
              ))}
            </ul>
          </div>
          {rows.some((r) => !r.isFree && r.calc && r.rate) && (
            <p className="text-[12.5px] text-muted-foreground">Com juros, o total cobrado é exatamente a parcela × o número de parcelas (ex.: {(() => { const r = rows.find((x) => !x.isFree && x.calc && x.rate); return r && r.calc ? `${r.n}x ${brl(r.calc.installmentCents)} = ${brl(r.calc.totalCents)} a ${rateLabel(r.rate ?? 0)} ${unit}` : ""; })()}).</p>
          )}
          {blocked && <p className="text-[13px] font-medium text-destructive">Informe a taxa de {missing.map((n) => `${n}x`).join(", ")} para ativar.</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4">
        <p className="text-[13px] text-muted-foreground">Na loja agora: <span className="font-semibold text-foreground">{summary(activeCardInstallments(published?.home), { max: resolvePaymentMethods(published?.checkout?.payment_methods).card.max_installments, free: resolvePaymentMethods(published?.checkout?.payment_methods).card.free_installments })}</span></p>
        <Button className="h-11 rounded-lg bg-fonts-wine px-4 text-[14px] font-semibold text-fonts-wine-foreground hover:bg-fonts-wine/90" disabled={!dirty || blocked} onClick={save}><Save size={18} />Salvar parcelamento</Button>
      </div>
    </section>
  );
}

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgePercent, CreditCard, Info, Loader2, Save, ShieldCheck } from "lucide-react";
import { CardInstallmentsCard } from "@/components/admin/CardInstallmentsCard";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { StoreDraft } from "@/components/admin/StorePageManager";
import { getProductBySlug } from "@/lib/store.functions";
import { pixDiscountCents, productPixPercent, resolvePaymentMethods } from "@/lib/payment-methods";
import { globalPixPercent, parseDiscountPercent, withPixDiscounts, type StoreDiscounts } from "@/lib/store-discounts";

export type ProductOption = { id: string; slug: string; title: string; active?: boolean };

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pctLabel = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

function publishedLabel(home: unknown) {
  const pct = globalPixPercent(home);
  return pct === null ? "Desativado" : `Ativo · ${pctLabel(pct)}`;
}

type CenterProps = { draft: StoreDraft; published: StoreDraft | null; products: ProductOption[]; onSave: (discounts: StoreDiscounts) => void };

/**
 * Central de Condições de Pagamento: edita só `home.discounts` no rascunho; a loja muda apenas ao publicar.
 * Cada cartão remonta só quando a sua parte do rascunho muda, para não perder edições do outro.
 */
export function DiscountsCenter(props: CenterProps) {
  const d = props.draft.home?.discounts;
  return (
    <div className="min-h-full bg-fonts-surface px-4 py-5 text-foreground sm:px-6 lg:px-8 lg:py-7">
      <div className="mx-auto max-w-[1100px] space-y-6">
        <header className="min-w-0">
          <h1 className="flex items-center gap-3 text-[28px] font-bold tracking-tight sm:text-[32px]"><span className="grid size-10 place-items-center rounded-xl bg-fonts-wine-soft text-fonts-wine"><CreditCard size={22} /></span>Condições de Pagamento</h1>
          <p className="mt-1 text-[14px] text-muted-foreground sm:text-[15px]">Desconto no Pix e parcelamento no cartão desta loja. Tudo fica no rascunho até você publicar.</p>
        </header>
        <PixDiscountCard key={JSON.stringify(d?.pix_global ?? null)} {...props} />
        <CardInstallmentsCard key={JSON.stringify(d?.card_installments ?? null)} {...props} />
      </div>
    </div>
  );
}

function PixDiscountCard({ draft, published, products, onSave }: CenterProps) {
  const current = draft.home?.discounts?.pix_global;
  const [enabled, setEnabled] = useState(current?.enabled === true);
  const [text, setText] = useState(current ? String(current.percent).replace(".", ",") : "");
  const percent = parseDiscountPercent(text);
  const invalid = enabled && percent === null;
  const dirty = enabled !== (current?.enabled === true) || (percent ?? null) !== (current?.percent ?? null);

  const choices = useMemo(() => products.filter((p) => p.active !== false), [products]);
  const [slug, setSlug] = useState(choices[0]?.slug ?? "");
  const fetchProduct = useServerFn(getProductBySlug);
  const productQuery = useQuery({ queryKey: ["discounts-preview-product", slug], enabled: !!slug, staleTime: 60_000, queryFn: () => fetchProduct({ data: { slug } }) });
  const product = productQuery.data ?? null;

  const preview = useMemo(() => {
    if (!product) return null;
    const priceCents = Math.round(Number(product.price) * 100);
    const home = { discounts: { pix_global: { enabled, percent: percent ?? 0 } } };
    const cfg = withPixDiscounts(resolvePaymentMethods(draft.checkout?.payment_methods), enabled && percent !== null ? home : undefined, product.sections);
    const offCents = pixDiscountCents(priceCents, cfg);
    const own = productPixPercent(product.sections);
    const source = !cfg.pix.enabled ? "Pix desativado nas formas de pagamento da loja" : own !== null ? `Desconto individual do produto (${pctLabel(own)}) — tem prioridade sobre o global` : enabled && percent !== null ? "Desconto global da loja" : cfg.pix.discount_enabled ? "Regra de desconto Pix de Pagamentos (global desativado)" : "Sem desconto Pix";
    const appliedPct = cfg.pix.enabled && cfg.pix.discount_enabled && cfg.pix.discount_type === "percent" ? cfg.pix.discount_value : null;
    return { priceCents, offCents, finalCents: priceCents - offCents, appliedPct, source };
  }, [product, enabled, percent, draft.checkout?.payment_methods]);

  function save() {
    if (invalid) { toast.error("Digite um percentual entre 0% e 100%."); return; }
    onSave({ ...(draft.home?.discounts ?? {}), pix_global: { enabled, percent: percent ?? current?.percent ?? 0 } });
    toast.success("Desconto salvo no rascunho. Clique em Publicar para aplicar na loja.");
  }

  return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-5">
              <h2 className="flex items-center gap-2 text-[18px] font-bold"><BadgePercent size={20} className="text-fonts-wine" />Desconto global no Pix</h2>
              {dirty && <span className="rounded-full bg-fonts-wine-soft px-2.5 py-1 text-[11px] font-semibold text-fonts-wine">Alterações não salvas</span>}
            </div>
            <div className="space-y-5 px-6 py-5">
              <div className="flex items-center justify-between gap-4">
                <div><Label htmlFor="pix-global-on" className="text-[15px] font-bold">Ativar desconto global no Pix</Label><p className="mt-0.5 text-[13px] text-muted-foreground">Quando desativado, valem só os descontos individuais e a regra de Pagamentos.</p></div>
                <Switch id="pix-global-on" checked={enabled} onCheckedChange={setEnabled} />
              </div>
              <div>
                <Label htmlFor="pix-global-pct" className="text-[15px] font-bold">Percentual de desconto</Label>
                <div className="relative mt-2 max-w-[220px]">
                  <Input id="pix-global-pct" inputMode="decimal" value={text} disabled={!enabled} placeholder="Ex.: 5" aria-invalid={invalid}
                    onChange={(e) => setText(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 6))} className="h-12 rounded-lg pr-10 text-[16px]" />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">{[3, 5, 7, 10].map((n) => <Button key={n} type="button" size="sm" variant="outline" disabled={!enabled} className="h-8 rounded-full px-3 text-[12px]" onClick={() => setText(String(n))}>{n}%</Button>)}</div>
                {invalid && <p className="mt-2 text-[13px] font-medium text-destructive">Digite um valor entre 0% e 100% (até 2 casas decimais).</p>}
              </div>
              <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-[13px] text-muted-foreground">
                <p className="flex items-start gap-2"><Info size={15} className="mt-0.5 shrink-0" />Prioridade: desconto individual do produto (inclusive 0%) → desconto global. Os descontos nunca se somam.</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-[13px] text-muted-foreground">Na loja agora: <span className="font-semibold text-foreground">{publishedLabel(published?.home)}</span></p>
                <Button className="h-11 rounded-lg bg-fonts-wine px-4 text-[14px] font-semibold text-fonts-wine-foreground hover:bg-fonts-wine/90" disabled={!dirty || invalid} onClick={save}><Save size={18} />Salvar configuração</Button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border px-6 py-5"><h2 className="text-[18px] font-bold">Pré-visualização do desconto</h2><p className="mt-0.5 text-[13px] text-muted-foreground">Só simulação: não altera preços nem cobranças.</p></div>
            <div className="space-y-4 px-6 py-5">
              {choices.length ? (
                <Select value={slug} onValueChange={setSlug}>
                  <SelectTrigger aria-label="Produto da pré-visualização" className="h-12 rounded-lg"><SelectValue placeholder="Escolha um produto" /></SelectTrigger>
                  <SelectContent>{choices.map((p) => <SelectItem key={p.id} value={p.slug}>{p.title}</SelectItem>)}</SelectContent>
                </Select>
              ) : <p className="text-[13px] text-muted-foreground">Nenhum produto ativo nesta loja.</p>}
              {productQuery.isLoading ? <div className="grid h-40 place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div> : preview ? (
                <dl className="divide-y divide-border rounded-xl border border-border">
                  <div className="flex items-center justify-between px-4 py-3"><dt className="text-[14px] text-muted-foreground">Preço normal</dt><dd className="text-[15px] font-semibold">{brl(preview.priceCents)}</dd></div>
                  <div className="flex items-center justify-between px-4 py-3"><dt className="text-[14px] text-muted-foreground">Percentual Pix aplicado</dt><dd className="text-[15px] font-semibold">{preview.appliedPct !== null ? pctLabel(preview.appliedPct) : "—"}</dd></div>
                  <div className="flex items-center justify-between px-4 py-3"><dt className="text-[14px] text-muted-foreground">Economia</dt><dd className="text-[15px] font-semibold text-success">{brl(preview.offCents)}</dd></div>
                  <div className="flex items-center justify-between bg-fonts-wine-soft px-4 py-4"><dt className="text-[15px] font-bold">Preço final no Pix</dt><dd className="text-[20px] font-bold text-fonts-wine">{brl(preview.finalCents)}</dd></div>
                </dl>
              ) : slug ? <p className="text-[13px] text-muted-foreground">Não foi possível carregar este produto.</p> : null}
              {preview && <p className="flex items-start gap-2 text-[13px] text-muted-foreground"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-fonts-wine" />{preview.source}. O cartão continua sem o desconto do Pix.</p>}
            </div>
          </section>
        </div>
  );
}

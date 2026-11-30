import { ChevronDown, ChevronUp, Minus, Plus, X } from "lucide-react";
import type { NcResolved } from "@/lib/new-checkout";
import { brl } from "@/lib/format";
import { NcCard } from "./NcParts";
import { Button } from "@/components/ui/button";

/** Um item do resumo: foto à esquerda, nome e quantidade no centro, preços à direita. */
export type NcSummaryItem = {
  id: string;
  image: string | null;
  title: string;
  variant?: string | undefined;
  /** Quantidade atual do item no carrinho. */
  quantity: number;
  /** Limite de quantidade (estoque/variantes), já resolvido por quem monta o item. */
  maxQuantity: number;
  /** Valor cobrado por este item (unitário × quantidade), em centavos. */
  lineCents: number;
  /** Preço de comparação do item em centavos; riscado só quando maior que lineCents. */
  previousCents?: number | undefined;
  /** Presente quando a quantidade pode mudar; ausente em itens fixos (oferta adicional). */
  onQuantity?: ((q: number) => void) | undefined;
  /** Presente quando o item pode ser retirado do pedido. */
  onRemove?: (() => void) | undefined;
};

/** Linha de valor do resumo: rótulo à esquerda, valor à direita. */
export type NcSummaryLine = { label: string; value: string; green?: boolean };

export type NcSummaryProps = {
  cfg: NcResolved;
  open: boolean;
  onToggle: () => void;
  /** Itens contados no texto "Produtos no carrinho". */
  itemCount: number;
  items: NcSummaryItem[];
  lines: NcSummaryLine[];
  totalCents: number;
  /** Pix selecionado com desconto aplicado: total em verde e identificação "NO PIX". */
  totalOnPix: boolean;
  /** Texto de parcelas (ex.: "6x de R$ 50,27") quando o cartão está selecionado. */
  installmentText?: string | null | undefined;
  /** Economia real da compra em centavos; o selo só aparece quando maior que zero. */
  savingsCents: number;
  couponSlot?: React.ReactNode;
  /** Condição real do Pix, fornecida pelo checkout (percentual ou valor fixo). */
  pixDiscountText?: string | null;
  pixBeforeSelection?: boolean;
};

/** Valor de desconto no formato da referência: "R$ -11,03". */
export function brlMinus(cents: number) {
  return `R$ -${brl(Math.abs(cents) / 100).replace(/^R\$\s*/, "")}`;
}

/**
 * Resumo do pedido recolhível: cabeçalho com seta e X, produtos com quantidade,
 * detalhamento dos valores, total em destaque e selo de economia.
 * Só apresenta — todo valor vem de quem monta `items`, `lines` e `totalCents`.
 */
/** Carteira da referência: corpo preenchido, aba inclinada e fecho vazado. */
function SummaryWallet() {
  return <svg className="nc-summary-wallet" viewBox="0 0 40 36" fill="none" aria-hidden="true">
    <path d="M6 8.5 29 4.8c2-.3 3.3.8 3.6 2.4l1 5.8H7.5C4 13 3 9.2 6 8.5Z" stroke="currentColor" strokeWidth="2.3" />
    <path d="M6 10.2h27a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H6a5 5 0 0 1-5-5v-15a5 5 0 0 1 5-5Z" fill="currentColor" />
    <path d="M29 19h9v9h-9a4.5 4.5 0 0 1 0-9Z" fill="currentColor" />
    <circle cx="29.2" cy="23.5" r="2.4" className="nc-summary-wallet-clasp" />
  </svg>;
}

export function NcSummary({ cfg, open, onToggle, itemCount, items, lines, totalCents, totalOnPix, installmentText, savingsCents, couponSlot, pixDiscountText, pixBeforeSelection }: NcSummaryProps) {
  const showInstallments = !!installmentText && cfg.summary.show_installments;
  return <NcCard className="nc-summary" style={{ padding: 0, overflow: "hidden" }}>
    <div className="nc-summary-heading">
      <Button variant="ghost" size="icon" type="button" onClick={onToggle} aria-expanded={open} aria-label={open ? "Recolher resumo do pedido" : "Abrir resumo do pedido"} className="nc-summary-toggle">
        {open ? <ChevronUp /> : <ChevronDown />}
      </Button>
      <div className="nc-summary-heading-copy">
        <h2>{cfg.summary.title}</h2>
        <p>{cfg.summary.items_label}: <strong>{String(itemCount).padStart(2, "0")}</strong></p>
      </div>
      {!open && <span className="nc-summary-price" data-price>{pixBeforeSelection && <small className="block">Total no Pix</small>}{brl(totalCents / 100)}</span>}
      {open && <Button variant="ghost" size="icon" type="button" onClick={onToggle} aria-label="Fechar resumo do pedido" className="nc-summary-close"><X /></Button>}
    </div>
    {open && <>
      {items.map(it => {
        const previous = it.previousCents ?? 0;
        return <div key={it.id} className="nc-summary-item">
          {it.image ? <img src={it.image} alt={it.title} className="nc-summary-image" /> : <span aria-hidden="true" className="nc-summary-image" />}
          <div className="nc-summary-product">
            <p className="nc-summary-product-title" data-product-title>{it.title}</p>
            {it.variant && <p className="nc-summary-variant">{it.variant}</p>}
            <div className="nc-summary-product-bottom">
              {it.onQuantity ? <div className="nc-summary-quantity">
                <Button variant="ghost" size="icon" type="button" aria-label="Diminuir quantidade" disabled={it.quantity <= 1} onClick={() => it.onQuantity?.(Math.max(1, it.quantity - 1))}><Minus /></Button>
                <span>{it.quantity}</span>
                <Button variant="ghost" size="icon" type="button" aria-label="Aumentar quantidade" disabled={it.quantity >= it.maxQuantity} onClick={() => it.onQuantity?.(Math.min(it.maxQuantity, it.quantity + 1))}><Plus /></Button>
              </div> : it.onRemove ? <Button variant="ghost" size="sm" type="button" onClick={it.onRemove} className="nc-summary-remove"><X /> Remover</Button> : <span />}
              <div className="nc-summary-item-price">
                {previous > it.lineCents && <s>{brl(previous / Math.max(1, it.quantity) / 100)}</s>}
                <span data-price>{brl(it.lineCents / Math.max(1, it.quantity) / 100)}</span>
              </div>
            </div>
          </div>
        </div>;
      })}
      {couponSlot && <div className="nc-summary-coupon hidden lg:block">{couponSlot}</div>}
      <div className="nc-summary-totals">
        <div className="nc-summary-lines">
          {lines.map((l, i) => <div key={`${l.label}-${i}`} className="nc-summary-line">
            <span>{l.label === "Desconto Pix:" ? "Desconto no Pix:" : l.label}</span>
            <span className={l.green ? "nc-summary-discount" : undefined}>{l.value}</span>
          </div>)}
        </div>
        <div className="nc-summary-total">
          <strong>{pixBeforeSelection ? "Total no Pix:" : "Valor total:"}</strong>
          <div className="nc-summary-total-price">
            <strong data-price className={totalOnPix ? "nc-summary-discount" : undefined}>{brl(totalCents / 100)}</strong>
            {totalOnPix ? <span>{pixDiscountText ? `(no Pix com ${pixDiscountText})` : "No Pix"}</span> : showInstallments && <span>{installmentText}</span>}
          </div>
        </div>
        {cfg.summary.show_savings && savingsCents > 0 && <p className="nc-summary-savings">
          <SummaryWallet /><span>{cfg.summary.savings_text} <strong>{brl(savingsCents / 100)}</strong></span>
        </p>}
      </div>
    </>}
  </NcCard>;
}

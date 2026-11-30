import { useEffect, useRef, useState } from "react";
import { Copy, Check, LoaderCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PixIcon } from "@/components/store/VerifiedBadge";
import { PixQr } from "@/components/checkout/PixQr";
import { brl, mmss } from "@/lib/format";
import { boldParts, type NcResolved } from "@/lib/new-checkout";
import { NcCard, NcSection, ncHeading } from "./NcParts";
import { NcPixDetails } from "./NcPixDetails";
import "./checkout-pix-finish.css";

/**
 * Página Pix do checkout novo. Código, valor e prazo vêm da cobrança real do gateway;
 * na prévia do editor recebe um código de exemplo marcado como tal.
 */
export function NcPixPage({
  cfg,
  orderNumber,
  total,
  code,
  qr,
  secondsLeft,
  onNewPix,
  newPixBusy = false,
  preview,
  paymentStatus = "aguardando_pagamento",
}: {
  cfg: NcResolved;
  orderNumber: string;
  total: number;
  code: string | null;
  qr: string | null;
  secondsLeft: number;
  onNewPix: () => void;
  newPixBusy?: boolean;
  preview?: boolean;
  paymentStatus?: string;
}) {
  const p = cfg.pix;
  const finishStyle = p.visual_finish === "luminous" ? {
    boxShadow: "var(--nc-pix-finish-shadow)", background: "var(--nc-pix-finish-surface), var(--nc-card)",
  } : {};
  const [copied, setCopied] = useState(false);
  const feedbackTimer = useRef<number | undefined>(undefined);
  const expired = secondsLeft <= 0;
  const awaiting = paymentStatus === "aguardando_pagamento" || paymentStatus === "pendente";
  const paid = paymentStatus === "pago" || paymentStatus === "aprovado";
  useEffect(() => {
    setCopied(false);
    return () => window.clearTimeout(feedbackTimer.current);
  }, [code]);
  async function copy() {
    if (!code || expired) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(p.copied_label);
      window.clearTimeout(feedbackTimer.current);
      feedbackTimer.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  }
  const codeBox = code && (
    <p
      data-nc-type="content"
      tabIndex={0}
      aria-label="Código Pix Copia e Cola"
      className="nc-pix-code select-all truncate rounded-md border border-dashed px-3 py-3"
      style={{
        borderColor: "var(--nc-field-border)",
        background: "color-mix(in srgb, var(--nc-border) 30%, var(--nc-card))",
        color: "var(--nc-text)",
      }}
      title={code}
    >
      {code}
    </p>
  );
  const copyBtn = code && (
    <button
      data-nc-type="button"
      type="button"
      onClick={() => void copy()}
      className="nc-pix-copy flex w-full items-center justify-center gap-2.5 uppercase"
      style={{
        backgroundColor: p.button_bg,
        color: "var(--nc-btn-text)",
        borderRadius: "var(--nc-btn-radius)",
        minHeight: "var(--nc-btn-h)",
        fontFamily: "var(--nc-type-button-font)",
      }}
    >
      {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}{" "}
      <span aria-live="polite">{copied ? p.copied_label : p.copy_label}</span>
    </button>
  );

  return (
    <NcSection
      cfg={cfg}
      k="pix"
      className={`nc-pix-page space-y-3 ${p.layout === "clean" ? "nc-pix-clean" : ""} ${p.visual_finish === "luminous" ? "nc-pix-luminous" : ""}`}
    >
      {preview && (
        <p
          data-nc-type="content"
          className="rounded-md px-3 py-2 text-center"
          style={{
            background: "color-mix(in srgb, var(--nc-accent) 10%, var(--nc-card))",
            color: "var(--nc-accent)",
          }}
        >
          Prévia com código de exemplo · nenhum Pix real foi gerado
        </p>
      )}
      <NcCard className="nc-pix-payment space-y-4 text-center" style={finishStyle}>
        <div
          className="nc-pix-order flex items-center justify-center gap-2.5 border-b pb-3"
          style={{ borderColor: "var(--nc-border)" }}
        >
          <span
            className="nc-pix-brand-icon grid size-9 place-items-center rounded-full"
            style={{ backgroundColor: "color-mix(in srgb, var(--nc-success) 14%, var(--nc-card))" }}
          >
            <PixIcon size={18} />
          </span>
          <p data-nc-type="secondary" className="" style={{ color: "var(--nc-muted)" }}>
            Código da compra: <strong style={{ color: "var(--nc-text)" }}>{orderNumber}</strong>
          </p>
        </div>
        <h1
          data-nc-type="title"
          className="nc-pix-title mx-auto max-w-[300px]"
          style={{
            ...ncHeading,
            fontSize: "var(--nc-type-title-size)",
            lineHeight: p.layout === "clean" ? "max(1.35, var(--nc-type-title-line))" : undefined,
          }}
        >
          {!awaiting
            ? paid
              ? "Pagamento confirmado."
              : "Este Pix não está disponível para pagamento."
            : expired
              ? "O prazo deste Pix terminou."
              : p.title}
        </h1>
        {awaiting && (
          <div>
            <p
              data-nc-type="total"
              className="nc-pix-timer tabular-nums"
              style={{ color: p.timer_color }}
            >
              {mmss(Math.max(0, secondsLeft))}
            </p>
            <p data-nc-type="content" className="mt-1.5" style={{ color: "var(--nc-text)" }}>
              {expired ? "Gere um novo código para concluir a compra." : p.expire_text}
            </p>
          </div>
        )}
        <div
          className="nc-pix-amount flex items-baseline justify-between gap-3 border-t pt-3 text-left"
          style={{ borderColor: "var(--nc-border)" }}
        >
          <span data-nc-type="content">{p.amount_label}:</span>
          <strong data-nc-type="total" className="tabular-nums">
            {brl(total)}
          </strong>
        </div>
        {!awaiting ? (
          <p data-nc-type="content" style={{ color: "var(--nc-muted)" }}>
            {paid
              ? "A confirmação foi recebida."
              : "Consulte o atendimento da loja para conferir o pedido."}
          </p>
        ) : expired ? (
          <button
            data-nc-type="button"
            type="button"
            onClick={onNewPix}
            disabled={newPixBusy}
            aria-busy={newPixBusy}
            className="flex w-full items-center justify-center gap-2 uppercase"
            style={{
              background: "var(--nc-btn)",
              color: "var(--nc-btn-text)",
              borderRadius: "var(--nc-btn-radius)",
              minHeight: "var(--nc-btn-h)",
            }}
          >
            {newPixBusy ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />} {newPixBusy ? "Gerando novo Pix…" : "Gerar novo Pix"}
          </button>
        ) : (
          <>
            {(qr || code) && (
              <div className="hidden justify-center lg:flex">
                <PixQr code={code} fallback={qr} className="size-44" />
              </div>
            )}
            {codeBox}
            {copyBtn}
            {code && p.show_pending && (
              <div
                role="status"
                aria-label="Status do pagamento Pix"
                className="nc-pix-pending"
                style={{ color: p.pending_color }}
              >
                <LoaderCircle
                  size={15}
                  className="nc-pix-pending-spinner"
                  style={{ color: p.pending_spinner_color }}
                  aria-hidden="true"
                />
                <span>{p.pending_text}</span>
              </div>
            )}
            {code && <NcPixDetails config={p} />}
          </>
        )}
      </NcCard>
      {p.show_how && awaiting && !expired && (
        <NcCard className="nc-pix-how space-y-4" style={finishStyle}>
          <h2
            data-nc-type="title"
            className="-mx-[var(--nc-pad)] border-b px-[var(--nc-pad)] pb-3"
            style={{ ...ncHeading, borderColor: "var(--nc-border)" }}
          >
            {p.how_title}
          </h2>
          <ol className="space-y-3">
            {p.steps
              .filter((s) => s.trim())
              .map((s, i) => (
                <li data-nc-type="content" key={i} className="flex items-start gap-2.5">
                  <span
                    data-nc-type="auxiliary"
                    className="grid size-[18px] shrink-0 place-items-center rounded-full text-white"
                    style={{ backgroundColor: "var(--nc-accent)" }}
                  >
                    {i + 1}
                  </span>
                  <span>
                    {boldParts(s).map((part, j) =>
                      part.bold ? (
                        <strong key={j}>{part.text}</strong>
                      ) : (
                        <span key={j}>{part.text}</span>
                      ),
                    )}
                  </span>
                </li>
              ))}
          </ol>
        </NcCard>
      )}
    </NcSection>
  );
}

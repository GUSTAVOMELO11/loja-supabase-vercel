/**
 * Central de Descontos (Editor Visual > Descontos).
 * Configuração opcional em `home.discounts`, publicada pelo editor e lida pelo checkout no servidor.
 * Arquivo seguro para navegador e servidor.
 */
import { z } from "zod";
import { CARD_PROVIDER_MAX_INSTALLMENTS, withProductPixDiscount, type PaymentMethodsConfig } from "./payment-methods";

export const GLOBAL_PIX_MAX = 100;

export const CARD_INSTALLMENTS_MAX = 12;

/** Parcelamento global no cartão (Condições de Pagamento). rates[i] = taxa de (i+1)x; null = não informada. */
export const cardInstallmentsSchema = z.object({
  enabled: z.boolean(),
  max: z.number().int().min(1).max(CARD_INSTALLMENTS_MAX),
  free: z.number().int().min(0).max(CARD_INSTALLMENTS_MAX),
  rate_mode: z.enum(["monthly", "total"]),
  rates: z.array(z.number().finite().min(0).max(100).nullable()).max(CARD_INSTALLMENTS_MAX),
});

export type CardInstallments = z.infer<typeof cardInstallmentsSchema>;

export const storeDiscountsSchema = z.object({
  card_installments: cardInstallmentsSchema.optional(),
  pix_global: z
    .object({
      enabled: z.boolean(),
      percent: z.number().finite().min(0).max(GLOBAL_PIX_MAX),
    })
    .optional(),
});

export type StoreDiscounts = z.infer<typeof storeDiscountsSchema>;

/** Converte "5", "5,5", 7.25 em percentual válido (0–100, 2 casas). Inválido = null. */
export function parseDiscountPercent(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.trim().replace("%", "").replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > GLOBAL_PIX_MAX) return null;
  return Math.round(n * 100) / 100;
}

/** Percentual global Pix ativo da loja; null quando desativado, ausente ou inválido. */
export function globalPixPercent(home: unknown): number | null {
  const g = (home as { discounts?: { pix_global?: { enabled?: unknown; percent?: unknown } } } | null | undefined)?.discounts?.pix_global;
  if (!g || g.enabled !== true) return null;
  return parseDiscountPercent(g.percent);
}

/** Aplica o desconto global como padrão da loja (substitui o desconto Pix de Pagamentos, sem somar). */
export function withGlobalPixDiscount(cfg: PaymentMethodsConfig, home: unknown): PaymentMethodsConfig {
  const pct = globalPixPercent(home);
  if (pct === null) return cfg;
  const label = pct.toLocaleString("pt-BR");
  return {
    ...cfg,
    pix: { ...cfg.pix, discount_enabled: pct > 0, discount_type: "percent", discount_value: pct, discount_text: pct > 0 ? `${label}% de desconto no PIX` : "" },
  };
}

/**
 * Formas de pagamento efetivas para um produto. Prioridade (nunca soma):
 * 1) desconto individual do produto (0 = sem desconto); 2) desconto global ativo; 3) regra de Pagamentos da loja.
 */
export function withPixDiscounts(cfg: PaymentMethodsConfig, home: unknown, sections: unknown): PaymentMethodsConfig {
  return withProductPixDiscount(withGlobalPixDiscount(cfg, home), sections);
}

/** Parcelas com juros cuja taxa ainda não foi informada (bloqueiam a ativação). */
export function missingInstallmentRates(c: Pick<CardInstallments, "max" | "free" | "rates">): number[] {
  const out: number[] = [];
  for (let n = c.free + 1; n <= c.max; n++) {
    const r = c.rates[n - 1];
    if (typeof r !== "number" || !Number.isFinite(r) || r < 0 || r > 100) out.push(n);
  }
  return out;
}

/** Parcelamento global ativo e completo; null = desativado, ausente ou com taxas faltando (vale a regra de Pagamentos). */
export function activeCardInstallments(home: unknown): CardInstallments | null {
  const parsed = cardInstallmentsSchema.safeParse((home as { discounts?: { card_installments?: unknown } } | null | undefined)?.discounts?.card_installments);
  if (!parsed.success || !parsed.data.enabled) return null;
  const c = parsed.data;
  if (c.free > c.max || missingInstallmentRates(c).length) return null;
  return c;
}

/**
 * Aplica o parcelamento global publicado sobre o cartão da loja. Respeita o limite do gateway de
 * cartão ativo (parcelas acima dele nunca são oferecidas). Não mexe no Pix nem no gateway.
 */
export function withCardInstallments(cfg: PaymentMethodsConfig, home: unknown): PaymentMethodsConfig {
  const c = activeCardInstallments(home);
  if (!c) return cfg;
  const limit = CARD_PROVIDER_MAX_INSTALLMENTS[cfg.card.provider] ?? CARD_INSTALLMENTS_MAX;
  const max = Math.min(c.max, limit);
  const free = Math.min(c.free, max);
  const rates = Array.from({ length: CARD_INSTALLMENTS_MAX }, (_, i) => (i < free ? 0 : c.rates[i] ?? 0));
  const old = cfg.card;
  return {
    ...cfg,
    card: {
      ...old,
      max_installments: max,
      free_installments: free,
      rates,
      rate_mode: c.rate_mode,
      // Textos padrão acompanham a nova condição; textos personalizados do lojista são mantidos.
      text: old.text === `Pague em até ${old.max_installments} parcelas` ? `Pague em até ${max} parcelas` : old.text,
      highlight: old.highlight === `Sem juros em até ${old.free_installments} parcelas` || old.highlight === "Consulte as condições de parcelamento" ? (free > 0 ? `Sem juros em até ${free} parcelas` : "Consulte as condições de parcelamento") : old.highlight,
    },
  };
}

/** Condições de pagamento efetivas de um produto: descontos Pix (inalterados) + parcelamento global no cartão. */
export function withPaymentConditions(cfg: PaymentMethodsConfig, home: unknown, sections: unknown): PaymentMethodsConfig {
  return withCardInstallments(withPixDiscounts(cfg, home, sections), home);
}

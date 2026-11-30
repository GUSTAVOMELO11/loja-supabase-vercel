import { gatewayRequest } from "./gateway-request.server";
/** Official CrazyPay/HiSo public docs, reviewed 2026-11-21. Pix only; never log bodies. */
import { z } from "zod";
import { isValidCpfCnpj } from "../format";
import { parseGatewayDate } from "../pix-time";
import type { GatewayConfig, PaymentProvider, PixChargeInput, PixChargeResult, StatusResult } from "./providers.server";

export const CRAZYPAY_BASE = "https://api.hiso.com.br";
const idSchema = z.string().trim().min(1).max(200);
const transaction = z.object({
  id: idSchema, amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  payment_method: z.literal("pix"), status: z.string().min(1).max(60),
  metadata: z.unknown().optional(), paid_at: z.string().nullish(),
  pix: z.object({ qr_code: z.string().max(10000).optional(), url: z.string().nullish(), expiration_date: z.string().nullish(), e2_e: z.string().nullish() }).optional(),
});
const creation = z.object({ success: z.literal(true), data: transaction });
const uncertain = (): PixChargeResult => ({ ok: false, uncertain: true, error: "A CrazyPay ainda não confirmou a geração do Pix. Aguarde antes de tentar novamente." });

/** Public diagnostics contain only a status and identifiers from fixed vocabularies, never provider text. */
export function crazypayDiagnostic(status: number, body: unknown) {
  const value = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const errors = value["errors"];
  const allowedFields = new Set([
    "amount", "paymentmethod", "customer", "customer.name", "customer.email", "customer.phone", "customer.document", "customer.document.number", "customer.document.type",
    "items", "items[]", "items[].title", "items[].unitprice", "items[].quantity", "items[].tangible", "items[].externalref",
    "shipping", "shipping.fee", "shipping.address", "shipping.address.street", "shipping.address.streetnumber", "shipping.address.neighborhood", "shipping.address.zipcode", "shipping.address.city", "shipping.address.state", "shipping.address.country",
    "pix", "pix.expiresindays", "metadata", "postbackurl", "ip",
  ]);
  const fields = errors && typeof errors === "object" && !Array.isArray(errors)
    ? Object.keys(errors).map(key => key.toLowerCase().replace(/\[\d+\]/g, "[]").replaceAll("_", "")).filter(key => allowedFields.has(key))
    : [];
  const text = (typeof body === "string" ? body : JSON.stringify(body) ?? "")
    .slice(0, 16000).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const vocabulary = ["amount", "valor", "total", "sum", "soma", "fee", "shipping", "frete", "item", "unit_price", "quantity", "tangible", "external_ref", "customer", "cliente", "document", "cpf", "cnpj", "phone", "telefone", "email", "address", "endereco", "zip_code", "cep", "expires", "minimum", "maximum", "minimo", "maximo", "required", "obrigatorio", "invalid", "invalido", "autorizado", "unauthorized", "forbidden", "auth", "credential", "chave", "key", "permission", "permissao", "disabled", "desativado", "unavailable", "indisponivel", "limite", "limit", "duplicate", "duplicado", "reference", "referencia", "company", "empresa", "merchant", "acquirer", "adquirente", "provider", "gateway", "pix", "balance", "saldo", "risk", "risco", "fraud", "fraude", "cloudflare", "captcha", "whitelist", "blocked", "bloqueado"];
  const constraints = ["integer", "inteiro", "centavo", "decimal", "reais", "positive", "positivo", "discount", "desconto", "equal", "igual", "mismatch", "divergente"];
  return { http_status: status, fields: [...new Set(fields)].sort(), terms: [...vocabulary, ...constraints].filter(term => text.includes(term)) };
}

function headers(config: GatewayConfig): Record<string, string> | null {
  // Both credentials are private per-store fields, never read from publicData.
  const pub = config.secrets["public_key"]?.trim();
  const secret = config.secrets["secret_key"]?.trim();
  if (!pub || !secret) return null;
  return { Authorization: `Basic ${btoa(`${pub}:${secret}`)}`, Accept: "application/json", "Content-Type": "application/json" };
}

export function crazypayPayload(input: PixChargeInput) {
  const amount = input.amountCents ?? Math.round(input.amount * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Valor do pedido inválido.");
  const document = input.customer.document.replace(/\D/g, "");
  if (!isValidCpfCnpj(document)) throw new Error("Confira o CPF/CNPJ informado.");
  const rawPhone = (input.customer.phone ?? "").replace(/\D/g, "");
  const phone = rawPhone.length === 10 || rawPhone.length === 11 ? `55${rawPhone}` : rawPhone;
  if (!/^55\d{10,11}$/.test(phone)) throw new Error("Informe um telefone válido com DDD.");
  if (!input.customer.name.trim() || !z.email().safeParse(input.customer.email.trim()).success) throw new Error("Confira o nome e o e-mail informados.");
  const orderId = z.uuid().safeParse(input.metadata?.["order_id"]);
  const storeId = z.uuid().safeParse(input.metadata?.["store_id"]);
  if (!orderId.success || !storeId.success) throw new Error("Referência do pedido inválida.");
  const fee = input.shipping?.fee ?? 0;
  if (!Number.isSafeInteger(fee) || fee < 0) throw new Error("Não foi possível confirmar o valor do pedido.");
  const items = input.items?.length ? input.items : [{ title: input.description, unit_price: amount - fee, quantity: 1, tangible: true }];
  if (items.some(i => !i.title.trim() || !Number.isSafeInteger(i.unit_price) || i.unit_price < 0 || !Number.isSafeInteger(i.quantity) || i.quantity < 1)) throw new Error("Itens do pedido inválidos.");
  if (items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0) + fee !== amount) throw new Error("Não foi possível confirmar o valor do pedido.");
  // amount and items.unit_price are documented in cents; shipping.fee has no documented unit.
  // Use one order item including delivery, as the checkout already does for bundled items/discounts.
  // Keep the actual shipping breakdown in the saved order, not the provider's ambiguous native fee.
  const chargeItems = fee > 0
    ? [{
        title: `${items.map(i => i.quantity > 1 ? `${i.quantity}x ${i.title}` : i.title).join(" + ")} (frete incluso)`,
        unit_price: amount,
        quantity: 1,
        tangible: items.some(i => i.tangible),
        external_ref: items.length === 1 && items[0]?.external_ref ? items[0].external_ref : input.orderNumber,
      }]
    : items.map(i => ({ title: i.title, unit_price: i.unit_price, quantity: i.quantity, tangible: i.tangible, ...(i.external_ref ? { external_ref: i.external_ref } : {}) }));
  const days = input.expiresInDays ?? 1;
  if (!Number.isSafeInteger(days) || days < 1) throw new Error("Validade do Pix inválida.");
  return {
    amount, payment_method: "pix",
    customer: { name: input.customer.name.trim(), email: input.customer.email.trim(), document: { number: document, type: document.length === 11 ? "cpf" : "cnpj" }, phone },
    items: chargeItems,
    ...(input.shipping ? { shipping: { fee: 0, address: input.shipping.address } } : {}),
    pix: { expires_in_days: days },
    ...(input.postbackUrl ? { postback_url: input.postbackUrl } : {}),
    metadata: { order_id: orderId.data, store_id: storeId.data, order_number: input.orderNumber, provider: "crazypay" },
  };
}

function mapStatus(raw: string): string {
  const statuses: Record<string, string> = { PAID: "paid", PENDING: "pending", REFUNDED: "refunded", FAILED: "failed", REFUSED: "refused", CHARGEBACK: "chargeback", PRECHARGEBACK: "prechargeback", EXPIRED: "expired", ERROR: "error" };
  return statuses[raw] ?? "unknown";
}
function metadata(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch { return {}; } }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
}
function unwrap(body: unknown): unknown {
  if (body && typeof body === "object" && "success" in body && body.success === false) return null;
  return body && typeof body === "object" && "data" in body ? body.data : body;
}
export function parseCrazypayStatus(body: unknown, transactionId: string): StatusResult {
  const parsed = transaction.safeParse(unwrap(body));
  if (!parsed.success || parsed.data.id !== transactionId) throw new Error("Consulta CrazyPay divergente ou inválida.");
  const tx = parsed.data;
  const status = mapStatus(tx.status);
  return { paid: status === "paid", status, transaction_id: tx.id, payment_method: tx.payment_method, amount_cents: tx.amount,
    metadata: metadata(tx.metadata), e2e: tx.pix?.e2_e ?? null,
    paid_at: tx.paid_at && !tx.paid_at.startsWith("0001-") && Number.isFinite(Date.parse(tx.paid_at)) ? tx.paid_at : null };
}
export function parseCrazypayCreate(body: unknown, expectedAmount: number): PixChargeResult {
  const parsed = creation.safeParse(body);
  if (!parsed.success) return uncertain();
  const tx = parsed.data.data;
  const expiry = tx.pix?.expiration_date ? parseGatewayDate(tx.pix.expiration_date) : NaN;
  if (tx.amount !== expectedAmount || !tx.pix?.qr_code?.startsWith("000201") || !Number.isFinite(expiry)) return uncertain();
  return { ok: true, transaction_id: tx.id, amount_cents: tx.amount, copy_paste: tx.pix.qr_code, qr_code: null,
    provider_status: mapStatus(tx.status), expiration_date: new Date(expiry).toISOString(),
    expires_in: Math.max(0, Math.floor((expiry - Date.now()) / 1000)), e2e: tx.pix.e2_e ?? null };
}

export const crazypay: PaymentProvider = {
  id: "crazypay",
  async testConnection(config) {
    try {
      const auth = headers(config);
      if (!auth) return { ok: false, error: "Informe public_key e secret_key da CrazyPay." };
      const res = await fetch(`${CRAZYPAY_BASE}/v1/company`, { headers: auth, redirect: "manual", signal: AbortSignal.timeout(10000) });
      if (res.status === 401 || res.status === 403) return { ok: false, error: "Falha de autenticação. Confira as credenciais da CrazyPay." };
      if (!res.ok) return { ok: false, error: "A consulta da CrazyPay está indisponível. Tente novamente." };
      return z.object({ id: idSchema }).safeParse(unwrap(await res.json().catch(() => null))).success
        ? { ok: true } : { ok: false, error: "A CrazyPay respondeu em formato inesperado." };
    } catch { return { ok: false, error: "Não foi possível conectar à CrazyPay. Tente novamente." }; }
  },
  async createPix(config, input) {
    let auth; let payload;
    try {
      auth = headers(config);
      if (!auth) return { ok: false, error: "Informe public_key e secret_key da CrazyPay." };
      payload = crazypayPayload(input);
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Confira os dados do pedido." }; }
    try {
      // No documented idempotency guarantee. Exactly one POST, never follow redirects/retry.
      const res = await gatewayRequest(config, `${CRAZYPAY_BASE}/v1/payment-transaction/create`, { method: "POST", headers: auth, body: JSON.stringify(payload), redirect: "manual", signal: AbortSignal.timeout(25000) });
      if (!res.ok) {
        if (![400, 401, 403, 404, 422].includes(res.status)) return uncertain();
        const raw = await res.text().catch(() => "");
        let body: unknown = raw;
        try { body = JSON.parse(raw); } catch { /* Only fixed vocabulary identifiers leave this function. */ }
        return { ok: false, uncertain: false, error: "A CrazyPay recusou os dados ou credenciais deste Pix.", provider_diagnostic: crazypayDiagnostic(res.status, body) };
      }
      return parseCrazypayCreate(await res.json().catch(() => null), payload.amount);
    } catch { return uncertain(); }
  },
  async getStatus(config, transactionId) {
    if (!idSchema.safeParse(transactionId).success) throw new Error("Referência Pix inválida.");
    const auth = headers(config);
    if (!auth) throw new Error("CrazyPay sem credenciais.");
    const res = await fetch(`${CRAZYPAY_BASE}/v1/payment-transaction/info/${encodeURIComponent(transactionId)}`, { headers: auth, redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error("Consulta CrazyPay indisponível.");
    return parseCrazypayStatus(await res.json().catch(() => null), transactionId);
  },
};

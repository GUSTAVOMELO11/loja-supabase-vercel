import { gatewayRequest } from "./gateway-request.server";
import { z } from "zod";
import { parseGatewayDate } from "../pix-time";
import type { GatewayConfig, PaymentProvider, PixChargeInput, PixChargeResult, StatusResult } from "./providers.server";

/** Official Celestefy docs bundle reviewed 2026-11-21; never share VenusPay's base. */
export const CELESTEFY_BASE = "https://iaaisxhaeszabbflvuxh.supabase.co/functions/v1";
export const celestefyUuid = z.string().uuid();
const creation = z.object({ success: z.literal(true), transaction_id: celestefyUuid, status: z.string().optional(), pix_copy_paste: z.string().min(6).max(10000), qr_code_base64: z.string().max(200000).nullish(), pix_qr_code_base64: z.string().max(200000).nullish(), expiration_date: z.string().nullish() });
const statusSchema = z.object({ transaction_id: celestefyUuid, payment_method: z.literal("pix"), status: z.string().max(60) });
function headers(config: GatewayConfig) {
  const key = config.secrets["api_key"]?.trim() ?? "";
  return /^sk_live_[A-Za-z0-9_-]+$/.test(key) ? { "x-api-key": key, "Content-Type": "application/json", accept: "application/json" } : null;
}
const failure = (status: number) => status === 401 || status === 403 ? "Confira a chave secreta (sk_live_) da Celestefy." : status === 429 ? "Limite de consultas da Celestefy. Aguarde." : "A Celestefy não confirmou a solicitação.";
export function mapCelestefyStatus(raw: string): string {
  return ({ pending: "pending", approved: "paid", failed: "failed", declined: "failed", expired: "expired", refunded: "refunded", chargeback: "chargeback" } as Record<string, string>)[raw.trim().toLowerCase()] ?? "unknown";
}
export function celestefyPayload(input: PixChargeInput) {
  const cents = input.amountCents ?? Math.round(input.amount * 100);
  if (!Number.isSafeInteger(cents) || cents < 500 || cents > 100000000) throw new Error("A Celestefy aceita Pix entre R$ 5,00 e R$ 1.000.000,00.");
  const name = input.customer.name.trim(); const email = input.customer.email.trim();
  if (!name || !z.email().safeParse(email).success) throw new Error("Confira o nome e o e-mail informados.");
  const document = input.customer.document.replace(/\D/g, ""); const phone = (input.customer.phone ?? "").replace(/\D/g, "");
  return { amount: cents / 100, payment_method: "pix", name, email, ...(document ? { document } : {}), ...(phone ? { phone } : {}), metadata: { ...input.metadata, order_number: input.orderNumber, provider: "celestefy" } };
}
export function parseCelestefyPix(body: unknown): PixChargeResult {
  const p = creation.safeParse(body);
  if (!p.success || !p.data.pix_copy_paste.startsWith("000201")) return { ok: false, uncertain: true, error: "A resposta Pix da Celestefy precisa ser confirmada. Aguarde antes de tentar novamente." };
  const image = p.data.qr_code_base64 ?? p.data.pix_qr_code_base64;
  const expiry = p.data.expiration_date ? parseGatewayDate(p.data.expiration_date) : NaN;
  return { ok: true, transaction_id: p.data.transaction_id, copy_paste: p.data.pix_copy_paste, qr_code: image && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(image) ? image : null, provider_status: mapCelestefyStatus(p.data.status ?? "pending"), expiration_date: Number.isFinite(expiry) ? new Date(expiry).toISOString() : null, expires_in: Number.isFinite(expiry) ? Math.max(0, Math.floor((expiry - Date.now()) / 1000)) : 3600 };
}
export function parseCelestefyStatus(body: unknown, transactionId: string): StatusResult {
  const p = statusSchema.safeParse(body);
  if (!p.success || p.data.transaction_id !== transactionId) throw new Error("Celestefy: referência ou método divergente.");
  const status = mapCelestefyStatus(p.data.status);
  // The public provider response does not attest amount or metadata. Never invent either.
  return { paid: status === "paid", status, transaction_id: p.data.transaction_id, payment_method: "pix" };
}
export const celestefy: PaymentProvider = {
  id: "celestefy",
  async testConnection(config) {
    const h = headers(config); if (!h) return { ok: false, error: "Informe a chave secreta (sk_live_) da Celestefy." };
    try {
      const res = await fetch(`${CELESTEFY_BASE}/balance`, { method: "GET", headers: h, redirect: "manual", signal: AbortSignal.timeout(10000) });
      const body = z.object({ success: z.literal(true), currency: z.literal("BRL") }).safeParse(await res.json().catch(() => null));
      return res.status === 200 && body.success ? { ok: true } : { ok: false, error: failure(res.status) };
    } catch { return { ok: false, error: "Não foi possível consultar a Celestefy. Tente novamente." }; }
  },
  async createPix(config, input) {
    const h = headers(config); if (!h) return { ok: false, error: "Informe a chave secreta (sk_live_) da Celestefy." };
    let payload; try { payload = celestefyPayload(input); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Confira os dados do pedido." }; }
    try {
      const res = await gatewayRequest(config, `${CELESTEFY_BASE}/process-payment`, { method: "POST", headers: h, body: JSON.stringify(payload), redirect: "manual", signal: AbortSignal.timeout(25000) });
      const body: unknown = await res.json().catch(() => null);
      return res.ok ? parseCelestefyPix(body) : { ok: false, error: failure(res.status), uncertain: ![400, 401, 403, 422].includes(res.status) };
    } catch { return { ok: false, uncertain: true, error: "A Celestefy ainda precisa confirmar a geração do Pix. Aguarde antes de tentar novamente." }; }
  },
  async getStatus(_config, transactionId) {
    if (!celestefyUuid.safeParse(transactionId).success) throw new Error("Celestefy: referência inválida.");
    const res = await fetch(`${CELESTEFY_BASE}/check-payment-status?transaction_id=${encodeURIComponent(transactionId)}`, { headers: { accept: "application/json" }, redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error("Celestefy: consulta indisponível.");
    return parseCelestefyStatus(await res.json().catch(() => null), transactionId);
  },
};
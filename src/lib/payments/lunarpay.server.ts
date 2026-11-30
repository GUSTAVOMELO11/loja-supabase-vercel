import { gatewayRequest } from "./gateway-request.server";
import { z } from "zod";
import { lunarpayReference } from "./lunarpay-reference";
import type { GatewayConfig, PaymentProvider, PixChargeInput, PixChargeResult, StatusResult } from "./providers.server";

export const LUNARPAY_BASE = "https://pixghost.site";
export const LUNARPAY_EXPIRY_MS = 20 * 60 * 1000;
const trackingKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "sck", "src"];
const reference = z.string().min(1).max(200);
const createSchema = z.object({ success: z.literal(true), pix_id: reference, amount: z.number().finite(), pix_code: z.string().min(6).max(10000) });
const statusSchema = z.object({ success: z.literal(true), id: z.number().int().positive(), external_id: reference, status: z.string().max(50), amount: z.number().finite(), amount_net: z.number().finite(), pix_id: reference, created_at: z.string().min(1).max(60) });
export function lunarCents(amount: number): number {
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents < 200 || Math.abs(amount * 100 - cents) > 0.000001) throw new Error("LunarPay: valor inválido.");
  return cents;
}
function headers(config: GatewayConfig) {
  const key = config.secrets["api_key"]?.trim();
  return key && !/[\r\n]/.test(key) ? { Authorization: `Bearer ${key}`, "Content-Type": "application/json", accept: "application/json" } : null;
}
const failure = (code: number) => code === 401 || code === 403 ? "Confira a chave de API da LunarPay." : code === 429 ? "Limite de consultas da LunarPay. Aguarde." : "A LunarPay não confirmou a solicitação.";
export function lunarpayPayload(input: PixChargeInput) {
  const cents = input.amountCents ?? lunarCents(input.amount);
  if (!Number.isSafeInteger(cents) || cents < 200) throw new Error("A LunarPay aceita Pix a partir de R$ 2,00.");
  const storeId = input.metadata?.["store_id"]; const orderId = input.metadata?.["order_id"];
  if (!storeId || !orderId) throw new Error("Não foi possível identificar a loja e o pedido.");
  const external_id = lunarpayReference(storeId, orderId);
  reference.parse(external_id);
  const tracking_params = Object.fromEntries(trackingKeys.flatMap(key => { const value = input.metadata?.[key]; return value && value.length <= 500 ? [[key, value]] : []; }));
  return { amount: cents / 100, external_id, ...(Object.keys(tracking_params).length ? { tracking_params } : {}) };
}
export async function parseLunarpayCreate(body: unknown, amountCents: number, startedAt = Date.now()): Promise<PixChargeResult> {
  const p = createSchema.safeParse(body);
  const uncertain: PixChargeResult = { ok: false, uncertain: true, error: "A LunarPay precisa confirmar a geração do Pix. Aguarde antes de tentar novamente." };
  if (!p.success || !p.data.pix_code.startsWith("000201")) return uncertain;
  try {
    if (lunarCents(p.data.amount) !== amountCents) return uncertain;
    const QR = await import("qrcode");
    const qr = await QR.toDataURL(p.data.pix_code, { width: 300, margin: 1, errorCorrectionLevel: "M" });
    return { ok: true, transaction_id: p.data.pix_id, amount_cents: amountCents, copy_paste: p.data.pix_code, qr_code: qr, provider_status: "pending", expiration_date: new Date(startedAt + LUNARPAY_EXPIRY_MS).toISOString(), expires_in: Math.max(0, Math.floor((startedAt + LUNARPAY_EXPIRY_MS - Date.now()) / 1000)) };
  } catch { return uncertain; }
}
export function parseLunarpayStatus(body: unknown, pixId: string, externalId: string): StatusResult {
  const p = statusSchema.safeParse(body);
  if (!p.success || p.data.pix_id !== pixId || p.data.external_id !== externalId) throw new Error("LunarPay: referência divergente.");
  const status = ({ paid: "paid", pending: "pending", expired: "expired", cancelled: "cancelled" } as Record<string,string>)[p.data.status] ?? "unknown";
  return { paid: status === "paid", status, transaction_id: p.data.pix_id, payment_method: "pix", amount_cents: lunarCents(p.data.amount), metadata: { external_id: p.data.external_id } };
}
export const lunarpay: PaymentProvider = {
  id: "lunarpay",
  async testConnection(config) {
    const h = headers(config); if (!h) return { ok: false, error: "Informe a chave de API da LunarPay." };
    try {
      const res = await fetch(`${LUNARPAY_BASE}/api_balance.php`, { method: "GET", headers: h, redirect: "manual", signal: AbortSignal.timeout(10000) });
      const shape = z.object({ success: z.literal(true), balance: z.number().finite(), pending_withdrawals: z.number().finite(), available: z.number().finite(), api_send_enabled: z.boolean() }).safeParse(await res.json().catch(() => null));
      return res.status === 200 && shape.success ? { ok: true } : { ok: false, error: failure(res.status) };
    } catch { return { ok: false, error: "Não foi possível consultar a LunarPay." }; }
  },
  async createPix(config, input) {
    const h = headers(config); if (!h) return { ok: false, error: "Informe a chave de API da LunarPay." };
    let payload; try { payload = lunarpayPayload(input); } catch { return { ok: false, error: "Confira o valor (mínimo R$ 2,00) e a identificação do pedido." }; }
    const startedAt = Date.now();
    try {
      const res = await gatewayRequest(config, `${LUNARPAY_BASE}/api.php`, { method: "POST", headers: h, body: JSON.stringify(payload), redirect: "manual", signal: AbortSignal.timeout(25000) });
      const body: unknown = await res.json().catch(() => null);
      return res.ok ? await parseLunarpayCreate(body, input.amountCents ?? lunarCents(input.amount), startedAt) : { ok: false, uncertain: ![400,401,403,422].includes(res.status), error: failure(res.status) };
    } catch { return { ok: false, uncertain: true, error: "A LunarPay precisa confirmar a geração do Pix. Aguarde antes de tentar novamente." }; }
  },
  async getStatus(config, pixId, context) {
    const h = headers(config); const externalId = context?.external_id;
    if (!h || !externalId || !reference.safeParse(externalId).success || !reference.safeParse(pixId).success) throw new Error("LunarPay: contexto de consulta ausente.");
    const res = await fetch(`${LUNARPAY_BASE}/check_status.php?external_id=${encodeURIComponent(externalId)}`, { method: "GET", headers: h, redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error("LunarPay: consulta indisponível.");
    return parseLunarpayStatus(await res.json().catch(() => null), pixId, externalId);
  },
};
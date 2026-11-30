import { gatewayRequest } from "./gateway-request.server";
/** Laranjinha Pix only. Private per-store credentials; no withdrawals/balance access. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { isValidCpfCnpj } from "@/lib/format";
import type {
  GatewayConfig,
  PaymentProvider,
  PixChargeInput,
  PixChargeResult,
  StatusResult,
} from "./providers.server";

export const LARANJINHA_BASE = "https://mqvdjjbkjglaimbnpcer.supabase.co/functions/v1/api-proxy";
const centsSchema = z.number().int().min(100).max(10_000_000);
const referenceSchema = z.string().trim().min(1).max(100);
const chargeSchema = z.object({
  id: referenceSchema,
  status: z.enum(["pending", "paid", "expired", "failed"]),
  amount_cents: centsSchema,
  qr_code: z.string().max(10_000).optional(),
  qr_code_image: z.string().max(1_000_000).nullable().optional(),
  expires_at: z.string().datetime({ offset: true }).optional(),
  paid_at: z.string().datetime({ offset: true }).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
const responseSchema = z.object({ ok: z.literal(true), charge: chargeSchema });

function headers(config: GatewayConfig): Record<string, string> {
  const key = config.secrets["api_key"]?.trim() ?? "";
  if (!/^sk_live_[A-Za-z0-9_-]+$/.test(key))
    throw new Error(
      "Informe a chave secreta sk_live_ da Laranjinha; a chave pública não gera Pix.",
    );
  return { "X-API-Key": key, "Content-Type": "application/json", Accept: "application/json" };
}

export function laranjinhaPayload(input: PixChargeInput) {
  const amount = input.amountCents ?? Math.round(input.amount * 100);
  if (!centsSchema.safeParse(amount).success)
    throw new Error("A Laranjinha aceita Pix de R$ 1,00 a R$ 100.000,00.");
  const name = input.customer.name.trim();
  const document = input.customer.document.replace(/\D/g, "");
  if (!name || document.length !== 11 || !isValidCpfCnpj(document))
    throw new Error("Informe o nome e um CPF válido para gerar o Pix.");
  const orderId = z.string().uuid().safeParse(input.metadata?.["order_id"]);
  const storeId = z.string().uuid().safeParse(input.metadata?.["store_id"]);
  if (!orderId.success || !storeId.success)
    throw new Error("Não foi possível confirmar a referência do pedido.");
  return {
    amount_cents: amount,
    description: input.description,
    payer: {
      name,
      document,
      ...(input.customer.email.trim() ? { email: input.customer.email.trim() } : {}),
    },
    metadata: { order_id: orderId.data, store_id: storeId.data },
  };
}

export function parseLaranjinhaStatus(body: unknown, transactionId: string): StatusResult {
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success || parsed.data.charge.id !== transactionId)
    throw new Error("Resposta de consulta inválida da Laranjinha.");
  const charge = parsed.data.charge;
  return {
    paid: charge.status === "paid",
    status: charge.status,
    amount_cents: charge.amount_cents,
    paid_at: charge.paid_at ?? null,
    metadata: charge.metadata ?? {},
  };
}

export async function parseLaranjinhaCreate(
  body: unknown,
  expectedAmount: number,
  expectedMetadata?: { order_id: string; store_id: string },
): Promise<PixChargeResult> {
  const parsed = responseSchema.safeParse(body);
  const charge = parsed.success ? parsed.data.charge : null;
  // An unexpected successful response can still represent a real charge. Never unlock another POST.
  if (
    !charge ||
    charge.amount_cents !== expectedAmount ||
    !charge.qr_code?.startsWith("000201") ||
    !charge.expires_at ||
    (expectedMetadata &&
      (charge.metadata?.["order_id"] !== expectedMetadata.order_id ||
        charge.metadata?.["store_id"] !== expectedMetadata.store_id))
  ) {
    return {
      ok: false,
      uncertain: true,
      error:
        "A resposta do Pix precisa ser confirmada pela Laranjinha. Aguarde antes de tentar novamente.",
    };
  }
  let image = charge.qr_code_image ?? null;
  if (!image || !/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(image)) {
    const QR = await import("qrcode");
    image = await QR.toDataURL(charge.qr_code, { width: 320, margin: 2 });
  }
  return {
    ok: true,
    transaction_id: charge.id,
    qr_code: image,
    copy_paste: charge.qr_code,
    provider_status: charge.status,
    amount_cents: charge.amount_cents,
    expiration_date: charge.expires_at,
    expires_in: Math.max(0, Math.floor((Date.parse(charge.expires_at) - Date.now()) / 1000)),
  };
}

export const laranjinha: PaymentProvider = {
  id: "laranjinha",
  async testConnection(config) {
    let auth: Record<string, string>;
    try {
      auth = headers(config);
    } catch {
      return {
        ok: false,
        error: "Informe a chave secreta sk_live_ da Laranjinha; a chave pública não gera Pix.",
      };
    }
    try {
      const res = await fetch(`${LARANJINHA_BASE}/me`, {
        headers: auth,
        // Workers supports manual/follow only. Reject redirects without forwarding the secret.
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });
      if (res.status >= 300 && res.status < 400)
        return {
          ok: false,
          error:
            "A Laranjinha retornou um redirecionamento inesperado. O teste de conexão foi interrompido.",
        };
      if (res.status === 401 || res.status === 403)
        return {
          ok: false,
          error: "A Laranjinha recusou a chave secreta. Confira a credencial sk_live_.",
        };
      if (res.status === 429)
        return {
          ok: false,
          error: "Limite de consultas da Laranjinha. Aguarde antes de testar novamente.",
        };
      const body = z
        .object({ ok: z.literal(true), account_id: z.string().min(1), mode: z.string().min(1) })
        .safeParse(await res.json().catch(() => null));
      if (!res.ok || !body.success)
        return { ok: false, error: "Não foi possível validar a conexão com a Laranjinha." };
      if (/test|sandbox|simulat/i.test(body.data.mode))
        return {
          ok: false,
          error: "A Laranjinha retornou um ambiente de teste. Use a chave de produção sk_live_.",
        };
      return { ok: true };
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      return {
        ok: false,
        error:
          name === "TimeoutError" || name === "AbortError"
            ? "A API da Laranjinha demorou para responder. Tente o teste de conexão novamente."
            : "O servidor da loja não conseguiu se conectar à API da Laranjinha. Tente novamente.",
      };
    }
  },
  async createPix(config, input) {
    let payload: ReturnType<typeof laranjinhaPayload>;
    let auth: Record<string, string>;
    try {
      auth = headers(config);
      payload = laranjinhaPayload(input);
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "Dados inválidos para gerar o Pix.",
      };
    }
    try {
      // POST /charges has NO documented idempotency header. One send only, including on network/5xx failure.
      const res = await gatewayRequest(config, `${LARANJINHA_BASE}/charges`, {
        method: "POST",
        headers: auth,
        body: JSON.stringify(payload),
        redirect: "manual",
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) {
        const definite = [400, 401, 403, 404, 422, 429].includes(res.status);
        return {
          ok: false,
          uncertain: !definite,
          error: definite
            ? "A Laranjinha recusou a geração do Pix. Confira os dados ou entre em contato com a loja."
            : "A geração do Pix precisa ser confirmada pela Laranjinha. Não gere outro pagamento agora.",
        };
      }
      return await parseLaranjinhaCreate(
        await res.json().catch(() => null),
        payload.amount_cents,
        payload.metadata,
      );
    } catch {
      return {
        ok: false,
        uncertain: true,
        error:
          "A conexão com a Laranjinha foi interrompida. Aguarde a confirmação antes de gerar outro Pix.",
      };
    }
  },
  async getStatus(config, transactionId) {
    if (!referenceSchema.safeParse(transactionId).success)
      throw new Error("Referência Pix inválida.");
    const res = await fetch(`${LARANJINHA_BASE}/charges/${encodeURIComponent(transactionId)}`, {
      headers: headers(config),
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error("Consulta Laranjinha indisponível.");
    return parseLaranjinhaStatus(await res.json().catch(() => null), transactionId);
  },
};

/** Constant-time HMAC over the exact bytes received, with both timestamp headers bound together. */
export function verifyLaranjinhaSignature(
  raw: string,
  signature: string | null,
  timestamp: string | null,
  secret: string,
  now = Date.now(),
): boolean {
  if (!secret || !timestamp || !/^\d{10,11}$/.test(timestamp)) return false;
  const match = /^t=(\d{10,11}),v1=([a-fA-F0-9]{64})$/.exec(signature ?? "");
  if (!match || match[1] !== timestamp || Math.abs(now / 1000 - Number(timestamp)) > 300)
    return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest();
  return timingSafeEqual(expected, Buffer.from(match[2]!, "hex"));
}

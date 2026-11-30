/** Admin-only gateway registry; returns presence markers, never saved secrets. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdminAuth } from "@/lib/admin-auth-middleware";
import { providerSpec } from "@/lib/payments/catalog";
import { gatewaySettingsDto, missingGatewayFields } from "@/lib/payments/gateway-settings";
import { activationFailure, gatewayActivationBlock, gatewayMethods, hasSafeActivation } from "@/lib/payments/activation";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("Acesso restrito ao administrador.");
}
const providerId = z.enum(["wappi", "freepay", "pinpay", "blackcat", "invictuspay", "codefy", "umbrellapag", "westpay", "venuspay", "pixxblack", "medusapay", "mercadopago", "asaas", "laranjinha", "crazypay", "celestefy", "lunarpay"]);
const storeInput = z.object({ store_id: z.string().uuid() });
const gatewayInput = storeInput.extend({ provider: providerId });
const settingsInput = gatewayInput.extend({
  environment: z.enum(["sandbox", "production"]),
  public_data: z.record(z.string(), z.string().trim().max(500)).default({}),
  secret_data: z.record(z.string(), z.string().trim().max(500)).default({}),
});

export const getStorePaymentSettings = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => storeInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [selector, gateways, store, validations, history] = await Promise.all([
      supabaseAdmin.from("store_payment_settings").select("provider,enabled").eq("store_id", data.store_id).maybeSingle(),
      supabaseAdmin.from("store_payment_gateways").select("provider,environment,public_data,secret_data,updated_at,configuration_version").eq("store_id", data.store_id).order("created_at"),
      supabaseAdmin.from("store_settings").select("checkout").eq("id", data.store_id).single(),
      supabaseAdmin.from("store_gateway_validations").select("provider,configuration_version,ok,reason,checked_at").eq("store_id", data.store_id),
      supabaseAdmin.from("store_gateway_activation_history").select("id,method,previous_provider,provider,changed_at").eq("store_id", data.store_id).order("changed_at", { ascending: false }).limit(10),
    ]);
    if (selector.error || gateways.error || store.error || validations.error || history.error) throw new Error("Não foi possível carregar os gateways e as validações de segurança.");
    const { resolvePaymentMethods } = await import("@/lib/payment-methods");
    const checkout = store.data.checkout as { payment_methods?: unknown } | null;
    const methods = resolvePaymentMethods(checkout?.payment_methods);
    return { provider: selector.data?.provider ?? "none", enabled: selector.data?.enabled ?? false,
      card_provider: methods.card.provider, card_enabled: methods.card.enabled,
      history: history.data ?? [],
      gateways: (gateways.data ?? []).map((row) => {
        const settings = { ...row, public_data: row.public_data as Record<string,string>, secret_data: row.secret_data as Record<string,string> };
        const validation = validations.data?.find(v => v.provider === row.provider) ?? null;
        return { ...gatewaySettingsDto(settings), updated_at: row.updated_at, validation, activation_block: gatewayActivationBlock(settings, validation) };
      }),
    };
  });

export const saveStorePaymentSettings = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => settingsInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const spec = providerSpec(data.provider);
    const publicData = Object.fromEntries(spec.fields.filter((f) => !f.secret).map((f) => [f.key, data.public_data[f.key] ?? ""]));
    const secrets = Object.fromEntries(spec.fields.filter((f) => f.secret && data.secret_data[f.key]).map((f) => [f.key, data.secret_data[f.key] ?? ""]));
    const { loadStorePayment } = await import("@/lib/payments/resolve.server");
    const current = await loadStorePayment(data.store_id, data.provider);
    const missing = missingGatewayFields({ provider: data.provider, environment: data.environment, public_data: publicData, secret_data: { ...current?.secret_data, ...secrets } });
    if (missing.length) return { ok: false as const, error: `Preencha: ${missing.join(", ")}.` };
    const { error } = await supabaseAdmin.rpc("save_store_payment_gateway", {
      p_store_id: data.store_id, p_provider: data.provider, p_environment: data.provider === "laranjinha" || data.provider === "crazypay" || data.provider === "celestefy" || data.provider === "lunarpay" ? "production" : data.environment, p_public_data: publicData, p_secret_data: secrets,
    });
    if (error) return { ok: false as const, error: "Não foi possível salvar este gateway. A configuração anterior foi mantida." };
    return { ok: true as const };
  });

export const activateStoreGateway = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => gatewayInput.extend({ method: z.enum(["pix", "card"]).default("pix") }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const fail = (code: string, error: string) => {
      // Diagnostic log: identifiers and reason code only, never credentials.
      console.warn("[gateway-activation] bloqueada", JSON.stringify({ store_id: data.store_id, provider: data.provider, method: data.method, code }));
      return { ok: false as const, error };
    };
    if (!gatewayMethods(data.provider).includes(data.method)) return fail("GW_UNSUPPORTED", activationFailure("GW_UNSUPPORTED", data.provider, data.method));
    const { loadStorePayment } = await import("@/lib/payments/resolve.server");
    const row = await loadStorePayment(data.store_id, data.provider);
    if (!row) return fail("GW_NOT_CONFIGURED", activationFailure("GW_NOT_CONFIGURED", data.provider));
    const { data: validation, error: validationError } = await supabaseAdmin.from("store_gateway_validations").select("configuration_version,ok,reason,checked_at").eq("store_id", data.store_id).eq("provider", data.provider).maybeSingle();
    if (validationError) return fail("DB_VALIDATION_READ", "Erro de banco de dados ao consultar o teste salvo. A configuração anterior foi mantida.");
    const block = gatewayActivationBlock(row, validation, Date.now(), data.method);
    if (block) return fail("PRECHECK", block);
    const { error } = await supabaseAdmin.rpc("activate_validated_store_gateway", { p_store_id: data.store_id, p_provider: data.provider, p_method: data.method, p_actor: context.userId });
    if (error) return fail(/^GW_[A-Z_]+$/.test(error.message) ? error.message : "DB_ERROR", activationFailure(error.message, data.provider, data.method));
    console.info("[gateway-activation] ativado", JSON.stringify({ store_id: data.store_id, provider: data.provider, method: data.method }));
    return { ok: true as const };
  });

export const setStorePaymentsEnabled = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => storeInput.extend({ enabled: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("store_payment_settings").update({ enabled: data.enabled }).eq("store_id", data.store_id).select("store_id").maybeSingle();
    return error || !row ? { ok: false as const, error: "Não foi possível alterar os pagamentos." } : { ok: true as const };
  });

export const testStoreGateway = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => gatewayInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { loadStorePayment, toGatewayConfig } = await import("@/lib/payments/resolve.server");
    const row = await loadStorePayment(data.store_id, data.provider);
    if (!row || missingGatewayFields(row).length) return { ok: false as const, error: "Salve as credenciais obrigatórias deste gateway antes do teste." };
    const { getProvider } = await import("@/lib/payments/providers.server");
    const provider = getProvider(row.provider);
    if (!provider) return { ok: false as const, error: "Gateway não disponível." };
    let outcome: { ok: boolean; error?: string };
    try {
      const result = await provider.testConnection(toGatewayConfig(row));
      // Never forward arbitrary provider content or account data to the browser.
      if (!result.ok) {
        const detail = result.error ?? "";
        const error = /autentic|credencia|chave|token|key/i.test(detail) ? "Falha de autenticação. Confira as credenciais deste gateway." : /tentativ|limite|aguarde/i.test(detail) ? "Limite de consultas do provedor. Aguarde antes de testar novamente." : "O provedor recusou a consulta ou está indisponível. Tente novamente.";
        // WestPay builds a credential-free message with the real HTTP status/provider text.
        outcome = { ok: false, error: (data.provider === "westpay" || data.provider === "venuspay" || data.provider === "pixxblack" || data.provider === "medusapay" || data.provider === "wappi" || data.provider === "laranjinha") && detail ? detail : error };
      } else {
        outcome = { ok: true };
      }
    } catch {
      outcome = { ok: false, error: "Erro de comunicação com o provedor. Tente novamente." };
    }
    if (hasSafeActivation(data.provider)) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.rpc("record_store_gateway_validation", { p_store_id: data.store_id, p_provider: data.provider, p_version: row.configuration_version, p_ok: outcome.ok, p_reason: outcome.error ?? "", p_actor: context.userId });
      if (error) return { ok: false as const, error: error.message === "GW_CONFIGURATION_CHANGED" ? activationFailure(error.message, data.provider) : "O resultado do teste não pôde ser salvo. A ativação continua bloqueada; teste novamente." };
    }
    return outcome.ok ? { ok: true as const } : { ok: false as const, error: outcome.error ?? "O teste falhou." };
  });

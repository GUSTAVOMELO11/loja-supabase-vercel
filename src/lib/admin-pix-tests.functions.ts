import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import { requireAdminAuth } from "@/lib/admin-auth-middleware";
import {
  pixTestProfileSchema,
  pixTestTargetSchema,
  type PixTestAttempt,
  type PixTestSettings,
} from "@/lib/payments/pix-test";
import { pixTestDiagnostic } from "@/lib/payments/pix-test-diagnostic";

type AdminContext = { userId: string; supabase: SupabaseClient<Database> };
type TestRow = Database["public"]["Tables"]["store_pix_tests"]["Row"];
const storeInput = z.object({ store_id: z.uuid() });
const attemptInput = pixTestTargetSchema.extend({ id: z.uuid() });

async function authorizeStore(context: AdminContext, storeId: string) {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (role.error || !role.data) throw new Error("Acesso restrito ao administrador.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const store = await supabaseAdmin
    .from("store_settings")
    .select("id")
    .eq("id", storeId)
    .maybeSingle();
  if (store.error || !store.data) throw new Error("Loja não disponível para este teste.");
  return supabaseAdmin;
}

/** No customer snapshots, credentials, provider bodies or access tokens leave this DTO. */
function attemptDto(row: TestRow): PixTestAttempt {
  const stored = (row.result ?? {}) as PixTestAttempt["result"];
  return {
    id: row.id,
    provider: row.provider,
    environment: row.environment,
    configuration_version: row.configuration_version,
    status: row.status as PixTestAttempt["status"],
    amount_cents: row.amount_cents,
    shipping_cents: row.shipping_cents,
    created_at: row.created_at,
    transaction_id: row.transaction_id,
    result: {
      ...(stored.error ? { error: stored.error } : {}),
      ...(stored.diagnostic ? { diagnostic: stored.diagnostic } : {}),
      ...(stored.qr_code ? { qr_code: stored.qr_code } : {}),
      ...(stored.copy_paste ? { copy_paste: stored.copy_paste } : {}),
      ...(stored.expires_at ? { expires_at: stored.expires_at } : {}),
      ...(stored.provider_status ? { provider_status: stored.provider_status } : {}),
    },
  };
}

export const getAdminPixTestSettings = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => pixTestTargetSchema.parse(data))
  .handler(async ({ data, context }): Promise<PixTestSettings> => {
    const db = await authorizeStore(context, data.store_id);
    const { loadStorePayment } = await import("@/lib/payments/resolve.server");
    const [profile, history, config] = await Promise.all([
      db
        .from("store_pix_test_profiles")
        .select("customer,address,amount_cents,shipping_cents,updated_at")
        .eq("store_id", data.store_id)
        .maybeSingle(),
      db
        .from("store_pix_tests")
        .select("*")
        .eq("store_id", data.store_id)
        .eq("provider", data.provider)
        .order("created_at", { ascending: false })
        .limit(5),
      loadStorePayment(data.store_id, data.provider),
    ]);
    if (
      profile.error ||
      history.error ||
      !config ||
      config.store_id !== data.store_id ||
      config.provider !== data.provider
    )
      throw new Error("Não foi possível carregar os dados de teste deste gateway.");
    const parsed = pixTestProfileSchema.safeParse(profile.data);
    return {
      profile:
        parsed.success && profile.data
          ? { ...parsed.data, updated_at: profile.data.updated_at }
          : null,
      environment: config.environment,
      configuration_version: config.configuration_version,
      attempts: (history.data ?? []).map(attemptDto),
    };
  });

export const saveAdminPixTestProfile = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) =>
    storeInput.extend({ profile: pixTestProfileSchema }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const db = await authorizeStore(context, data.store_id);
    const saved = await db
      .from("store_pix_test_profiles")
      .upsert(
        { store_id: data.store_id, ...data.profile, updated_by: context.userId },
        { onConflict: "store_id" },
      )
      .select("updated_at")
      .single();
    if (saved.error || !saved.data) throw new Error("Não foi possível salvar os dados de teste.");
    return { updated_at: saved.data.updated_at };
  });

export const createAdminPixTest = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) =>
    attemptInput
      .extend({ configuration_version: z.number().int(), profile_updated_at: z.string().min(1) })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<PixTestAttempt> => {
    const db = await authorizeStore(context, data.store_id);
    // A retried browser request reads the SAME attempt before touching any provider.
    const previous = await db
      .from("store_pix_tests")
      .select("*")
      .eq("store_id", data.store_id)
      .eq("provider", data.provider)
      .eq("id", data.id)
      .maybeSingle();
    if (previous.error) throw new Error("Não foi possível conferir a tentativa anterior.");
    if (previous.data) return attemptDto(previous.data);
    const { loadStorePayment, toGatewayConfig } = await import("@/lib/payments/resolve.server");
    const { missingGatewayFields } = await import("@/lib/payments/gateway-settings");
    const [config, storedProfile] = await Promise.all([
      loadStorePayment(data.store_id, data.provider),
      db.from("store_pix_test_profiles").select("*").eq("store_id", data.store_id).maybeSingle(),
    ]);
    if (
      !config ||
      config.store_id !== data.store_id ||
      config.provider !== data.provider ||
      missingGatewayFields(config).length
    )
      throw new Error("Configure as credenciais deste gateway antes de gerar um Pix de teste.");
    if (config.configuration_version !== data.configuration_version)
      throw new Error("As credenciais mudaram. Reabra o teste para conferir a configuração atual.");
    const profile = pixTestProfileSchema.safeParse(storedProfile.data);
    if (storedProfile.error || !storedProfile.data || !profile.success)
      throw new Error("Salve seus dados legítimos de teste antes de gerar o Pix.");
    if (storedProfile.data.updated_at !== data.profile_updated_at)
      throw new Error("Os dados de teste mudaram. Reabra esta janela antes de gerar o Pix.");
    const { getProvider } = await import("@/lib/payments/providers.server");
    const gateway = getProvider(config.provider);
    if (!gateway) throw new Error("Gateway não disponível para este teste.");
    const snapshot = profile.data;
    const inserted = await db
      .from("store_pix_tests")
      .insert({
        id: data.id,
        store_id: data.store_id,
        provider: data.provider,
        environment: config.environment,
        configuration_version: config.configuration_version,
        created_by: context.userId,
        status: "creating",
        ...snapshot,
      })
      .select("*")
      .single();
    if (inserted.error || !inserted.data) {
      // Both duplicate IDs and concurrent tabs fail closed. This lock never times out.
      const existing = await db
        .from("store_pix_tests")
        .select("*")
        .eq("store_id", data.store_id)
        .eq("provider", data.provider)
        .or(`id.eq.${data.id},status.in.(creating,uncertain)`)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!existing.error && existing.data) return attemptDto(existing.data);
      throw new Error(
        "Não foi possível registrar a tentativa. Nenhuma nova solicitação foi enviada ao gateway.",
      );
    }
    const row = inserted.data;
    let requestStarted = false;
    let lastStatus: number | null = null;
    let diagnostic: ReturnType<typeof pixTestDiagnostic> | undefined;
    const secrets = Object.values(config.secret_data);
    let basic = "";
    try {
      if (config.secret_data["public_key"] && config.secret_data["secret_key"])
        basic = btoa(`${config.secret_data["public_key"]}:${config.secret_data["secret_key"]}`);
    } catch {
      /* Invalid credentials will be rejected by the adapter. */
    }
    const sensitive = [
      ...secrets,
      ...Object.values(config.public_data),
      basic,
      snapshot.customer.document,
      snapshot.customer.email,
      snapshot.customer.phone,
    ];
    const gatewayConfig = {
      ...toGatewayConfig(config),
      observe: (event: import("@/lib/payments/gateway-request.server").GatewayDiagnosticEvent) => {
        if (event.stage === "request") requestStarted = true;
        else {
          lastStatus = event.http_status;
          diagnostic = pixTestDiagnostic(event.http_status, event.body, sensitive);
        }
      },
    };
    let status: PixTestAttempt["status"] = "uncertain";
    let result: PixTestAttempt["result"] = {};
    let transactionId: string | null = null;
    try {
      const { pixTestChargeInput } = await import("@/lib/payments/pix-test.server");
      const { getRequest } = await import("@tanstack/react-start/server");
      const { CHECKOUT_PATH } = await import("@/lib/checkout-route");
      const checkoutUrl = new URL(CHECKOUT_PATH, getRequest().url).href;
      const charge = await gateway.createPix(
        gatewayConfig,
        pixTestChargeInput(data.store_id, data.id, data.provider, snapshot, checkoutUrl),
      );
      if (charge.ok) {
        transactionId = charge.transaction_id;
        const { pixTestChargeResult } = await import("@/lib/payments/pix-test.server");
        result = await pixTestChargeResult(charge, snapshot.amount_cents);
        status = result.error ? "uncertain" : "generated";
      } else {
        const safeRejection =
          !requestStarted ||
          (lastStatus !== null && [400, 401, 403, 404, 405, 422, 429].includes(lastStatus));
        status = charge.uncertain || !safeRejection ? "uncertain" : "refused";
        const fallback = pixTestDiagnostic(lastStatus, { message: charge.error }, sensitive);
        result = {
          diagnostic: diagnostic ?? fallback,
          error:
            status === "uncertain"
              ? "A geração precisa ser confirmada no gateway antes de uma nova tentativa."
              : requestStarted
                ? "O gateway recusou esta tentativa de teste."
                : "A integração identificou um problema antes de enviar a solicitação.",
        };
      }
    } catch {
      status = requestStarted ? "uncertain" : "refused";
      result = {
        ...(diagnostic ? { diagnostic } : {}),
        error: requestStarted
          ? "A comunicação foi interrompida. Confira a tentativa no gateway antes de gerar outro Pix."
          : "Não foi possível preparar o teste. Confira os dados salvos.",
      };
    }
    const updated = await db
      .from("store_pix_tests")
      .update({ status, result: result as Json, transaction_id: transactionId })
      .eq("id", data.id)
      .eq("store_id", data.store_id)
      .eq("provider", data.provider)
      .eq("status", "creating")
      .select("*")
      .maybeSingle();
    // A storage failure leaves the durable creating lock in place, never an automatic POST retry.
    if (updated.error || !updated.data)
      return {
        ...attemptDto(row),
        result: {
          error:
            "O resultado ainda precisa ser confirmado. Atualize esta tentativa antes de iniciar outra.",
        },
      };
    return attemptDto(updated.data);
  });

export const refreshAdminPixTest = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => attemptInput.parse(data))
  .handler(async ({ data, context }): Promise<PixTestAttempt> => {
    const db = await authorizeStore(context, data.store_id);
    const found = await db
      .from("store_pix_tests")
      .select("*")
      .eq("id", data.id)
      .eq("store_id", data.store_id)
      .eq("provider", data.provider)
      .maybeSingle();
    if (found.error || !found.data)
      throw new Error("Tentativa de teste não encontrada nesta loja e gateway.");
    const row = found.data;
    if (
      !row.transaction_id ||
      row.status === "paid" ||
      row.status === "expired" ||
      row.status === "refused"
    )
      return attemptDto(row);
    const { loadStorePayment, toGatewayConfig } = await import("@/lib/payments/resolve.server");
    const config = await loadStorePayment(data.store_id, data.provider);
    if (
      !config ||
      config.store_id !== row.store_id ||
      config.provider !== row.provider ||
      config.configuration_version !== row.configuration_version ||
      config.environment !== row.environment
    )
      throw new Error(
        "As credenciais mudaram. Consulte esta transação no painel do gateway original.",
      );
    const { getProvider } = await import("@/lib/payments/providers.server");
    const gateway = getProvider(row.provider);
    if (!gateway) throw new Error("Gateway não disponível para consulta.");
    const { lunarpayReference } = await import("@/lib/payments/lunarpay-reference");
    let current: import("@/lib/payments/providers.server").StatusResult;
    try {
      current = await gateway.getStatus(toGatewayConfig(config), row.transaction_id, {
        external_id: lunarpayReference(row.store_id, row.id),
      });
    } catch {
      throw new Error("Não foi possível consultar o gateway. O resultado do teste foi preservado.");
    }
    const metadata = current.metadata ?? {};
    if (
      (current.transaction_id && current.transaction_id !== row.transaction_id) ||
      (current.amount_cents != null && current.amount_cents !== row.amount_cents) ||
      (metadata["order_id"] && metadata["order_id"] !== row.id) ||
      (metadata["store_id"] && metadata["store_id"] !== row.store_id)
    ) {
      throw new Error("O gateway retornou dados divergentes. O resultado do teste foi preservado.");
    }
    const next = current.paid
      ? "paid"
      : /^(expired|cancelled|canceled|refused|failed)$/i.test(current.status)
        ? "expired"
        : row.status;
    if (next === row.status) return attemptDto(row);
    const saved = await db
      .from("store_pix_tests")
      .update({ status: next })
      .eq("id", row.id)
      .eq("store_id", row.store_id)
      .eq("provider", row.provider)
      .eq("status", row.status)
      .select("*")
      .maybeSingle();
    if (saved.error || !saved.data)
      throw new Error("Não foi possível salvar o resultado da consulta.");
    return attemptDto(saved.data);
  });

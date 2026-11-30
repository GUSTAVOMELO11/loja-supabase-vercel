import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireAdminAuth } from "@/lib/admin-auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("Acesso restrito ao administrador.");
}

const UTMIFY_SRC = /^https:\/\/cdn\.utmify\.com\.br\/[A-Za-z0-9/_.\-]+\.js$/;

/**
 * Lê (sem executar) o formato codificado oficial da UTMify: atob("...") onde
 * byte0 = tamanho da chave, depois a chave XOR e o JSON {url, attributes}.
 */
function decodeUtmifyPayload(code: string): { url: string; pixelId: string | null } | null {
  const m = code.match(/atob\(\s*["']([A-Za-z0-9+/=]{20,8000})["']\s*\)/);
  if (!m) return null;
  try {
    const bin = atob(m[1]!);
    const bytes = Array.from(bin, (c) => c.charCodeAt(0) & 255);
    const n = bytes[0]!;
    if (!n || bytes.length <= n + 1) return null;
    const key = bytes.slice(1, 1 + n);
    const out = bytes.slice(1 + n).map((b, i) => b ^ key[i % n]!);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(out))) as { url?: unknown; globals?: unknown };
    if (typeof json.url !== "string" || !UTMIFY_SRC.test(json.url)) return null;
    const g = Array.isArray(json.globals) ? json.globals as { name?: unknown; value?: unknown }[] : [];
    const pid = g.find((x) => x?.name === "pixelId")?.value;
    return { url: json.url, pixelId: typeof pid === "string" && /^[A-Za-z0-9_\-]{4,80}$/.test(pid) ? pid : null };
  } catch { return null; }
}

export function decodeUtmifyLoader(code: string): string | null {
  return decodeUtmifyPayload(code)?.url ?? null;
}

/** Só aceita scripts hospedados pela própria UTMify (texto simples ou formato codificado oficial). */
export function utmifySrc(code: string): string | null {
  const m = code.match(/https:\/\/cdn\.utmify\.com\.br\/[A-Za-z0-9/_.\-]+\.js/);
  return m ? m[0] : decodeUtmifyLoader(code);
}
export function pixelIdFrom(code: string): string | null {
  const m = code.match(/pixelId\s*=\s*["']([A-Za-z0-9_\-]{4,80})["']/);
  return m ? m[1]! : decodeUtmifyPayload(code)?.pixelId ?? null;
}

/** Configuração pública: apenas os endereços dos scripts oficiais. */
export const getStoreUtmifyScripts = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { loadUtmifySettings } = await import("./utmify.server");
    const row = await loadUtmifySettings(data.store_id, false);
    if (!row) return null;
    return {
      utm_script_src: row.utm_script_enabled ? row.utm_script_src : null,
      pixel_script_src: row.pixel_enabled ? row.pixel_script_src : null,
      pixel_id: row.pixel_enabled ? row.pixel_id : null,
      extra_pixels: (row.extra_pixels ?? []).filter((x) => x.enabled && x.pixel_id && x.script_src).map((x) => ({ pixel_id: x.pixel_id, script_src: x.script_src })),
    };
  });

async function storeProducts(storeId: string): Promise<{ id: string; name: string }[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("products").select("id, name, title").eq("store_id", storeId).order("name").limit(500);
  if (error) throw new Error("Não foi possível carregar os produtos da loja.");
  return (data ?? []).map((p) => {
    const title = (p.title || "").trim();
    return { id: p.id, name: title && title !== p.name ? `${title} — interno: ${p.name}` : p.name, sort: title || p.name };
  }).sort((a, b) => a.sort.localeCompare(b.sort, "pt-BR")).map(({ id, name }) => ({ id, name }));
}

export const getStoreUtmify = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { loadUtmifySettings } = await import("./utmify.server");
    const row = await loadUtmifySettings(data.store_id);
    return {
      enabled: row?.enabled ?? false,
      token_configured: Boolean(row?.api_token),
      api_token: row?.api_token ?? "",
      utm_script_enabled: row?.utm_script_enabled ?? false,
      utm_script_src: row?.utm_script_src ?? "",
      pixel_enabled: row?.pixel_enabled ?? false,
      pixel_id: row?.pixel_id ?? "",
      pixel_script_src: row?.pixel_script_src ?? "",
      primary_product_ids: row?.primary_product_ids ?? [],
      extra_pixels: (row?.extra_pixels ?? []).map((x) => ({ label: x.label, pixel_id: x.pixel_id, enabled: x.enabled, product_ids: x.product_ids ?? [], api_token: row?.dashboard_tokens?.[x.pixel_id] ?? "", token_configured: Boolean(row?.dashboard_tokens?.[x.pixel_id]) })),
      products: await storeProducts(data.store_id),
    };
  });

export const saveStoreUtmify = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => z.object({
    store_id: z.string().uuid(),
    enabled: z.boolean(),
    api_token: z.string().trim().max(300).default(""),
    utm_script_enabled: z.boolean(),
    utm_script_code: z.string().max(5000).default(""),
    pixel_enabled: z.boolean(),
    pixel_code: z.string().max(5000).default(""),
    primary_product_ids: z.array(z.string().uuid()).max(500).optional(),
    extra_pixels: z.array(z.object({ label: z.string().trim().max(80).default(""), pixel_id: z.string().max(80).default(""), code: z.string().max(5000).default(""), enabled: z.boolean(), api_token: z.string().trim().max(300).default(''), clear_api_token: z.boolean().default(false), product_ids: z.array(z.string().uuid()).max(500).default([]) })).max(20).optional(),
  }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { loadUtmifySettings } = await import("./utmify.server");
    const current = await loadUtmifySettings(data.store_id);
    const token = data.api_token || current?.api_token || null;
    if (data.enabled && !token) return { ok: false as const, error: "Informe a credencial de API da UTMify antes de ativar." };
    const utmSrc = data.utm_script_code.trim() ? utmifySrc(data.utm_script_code) : current?.utm_script_src ?? null;
    if (data.utm_script_code.trim() && !utmSrc) return { ok: false as const, error: "Não encontrei o script oficial da UTMify (cdn.utmify.com.br) no código de UTMs." };
    if (data.utm_script_enabled && !utmSrc) return { ok: false as const, error: "Cole o script de UTMs antes de ativar." };
    let pixelSrc = current?.pixel_script_src ?? null;
    let pixelId = current?.pixel_id ?? null;
    if (data.pixel_code.trim()) {
      pixelSrc = utmifySrc(data.pixel_code); pixelId = pixelIdFrom(data.pixel_code);
      if (!pixelSrc || !pixelId) return { ok: false as const, error: "Não encontrei o pixelId e o script oficial da UTMify no código do Pixel." };
    }
    if (data.pixel_enabled && (!pixelSrc || !pixelId)) return { ok: false as const, error: "Cole o código do Pixel antes de ativar." };
    let extras = current?.extra_pixels ?? [];
    if (data.extra_pixels) {
      const next: { pixel_id: string; script_src: string; label: string; enabled: boolean; product_ids: string[] }[] = [];
      for (const [i, x] of data.extra_pixels.entries()) {
        if (x.code.trim()) {
          const src = utmifySrc(x.code), id = pixelIdFrom(x.code);
          if (!src || !id) return { ok: false as const, error: `Pixel adicional ${i + 1}: não encontrei o pixelId e o script oficial da UTMify.` };
          next.push({ pixel_id: id, script_src: src, label: x.label, enabled: x.enabled, product_ids: x.product_ids });
        } else {
          const old = extras.find((o) => o.pixel_id === x.pixel_id);
          if (!old) return { ok: false as const, error: `Pixel adicional ${i + 1}: cole o código do Pixel.` };
          next.push({ ...old, label: x.label, enabled: x.enabled, product_ids: x.product_ids });
        }
      }
      extras = next;
    }
    if (new Set(extras.map((x) => x.pixel_id)).size !== extras.length) return { ok: false as const, error: 'Há pixels adicionais repetidos.' };
    const primaryProducts = data.primary_product_ids ?? current?.primary_product_ids ?? [];
    const own = new Set((await storeProducts(data.store_id)).map((p) => p.id));
    if ([...primaryProducts, ...extras.flatMap((x) => x.product_ids ?? [])].some((id) => !own.has(id))) return { ok: false as const, error: "Há produtos selecionados que não pertencem a esta loja." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Private rows stay off browser-readable settings JSON. Empty inputs preserve saved tokens.
    if (data.extra_pixels) {
      const { nextDashboardToken } = await import('./utmify-dashboards.server');
      for (const [i, pixel] of extras.entries()) {
        const input = data.extra_pixels[i];
        if (!input) return { ok: false as const, error: 'Pixel adicional inválido.' };
        const apiToken = nextDashboardToken(input, current?.dashboard_tokens?.[pixel.pixel_id]);
        const query = apiToken
          ? supabaseAdmin.from('utmify_dashboard_credentials').upsert({ store_id: data.store_id, pixel_id: pixel.pixel_id, api_token: apiToken, updated_at: new Date().toISOString() }, { onConflict: 'store_id,pixel_id' })
          : supabaseAdmin.from('utmify_dashboard_credentials').delete().eq('store_id', data.store_id).eq('pixel_id', pixel.pixel_id);
        const { error: credentialError } = await query;
        if (credentialError) return { ok: false as const, error: 'Não foi possível salvar a credencial adicional.' };
      }
    }
    const { error } = await supabaseAdmin.from("store_utmify_settings").upsert({
      extra_pixels: extras, primary_product_ids: primaryProducts,
      store_id: data.store_id, enabled: data.enabled, api_token: token,
      utm_script_enabled: data.utm_script_enabled, utm_script_src: utmSrc,
      pixel_enabled: data.pixel_enabled, pixel_id: pixelId, pixel_script_src: pixelSrc, updated_at: new Date().toISOString(),
    } as never, { onConflict: "store_id" });
    if (error) return { ok: false as const, error: "Não foi possível salvar a integração UTMify." };
    if (data.extra_pixels) {
      const removedIds = Object.keys(current?.dashboard_tokens ?? {}).filter((id) => !extras.some((x) => x.pixel_id === id));
      if (removedIds.length) {
        const { error: cleanupError } = await supabaseAdmin.from('utmify_dashboard_credentials').delete().eq('store_id', data.store_id).in('pixel_id', removedIds);
        if (cleanupError) return { ok: false as const, error: 'Configuração salva; não foi possível remover uma credencial antiga. Salve novamente.' };
      }
    }
    return { ok: true as const };
  });

export const testStoreUtmify = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid(), pixel_id: z.string().max(80).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { loadUtmifySettings, testUtmify } = await import("./utmify.server");
    const row = await loadUtmifySettings(data.store_id);
    const pixel = data.pixel_id ? row?.extra_pixels?.find((x) => x.pixel_id === data.pixel_id) : null;
    const token = data.pixel_id ? (pixel ? row?.dashboard_tokens?.[pixel.pixel_id] : null) : row?.api_token;
    if (!token) return { ok: false, message: "Salve a credencial de API primeiro." };
    const r = await testUtmify(data.store_id, token, pixel?.label || 'Principal');
    return r.ok
      ? { ok: true, message: "A UTMify aceitou o pedido de teste (não é salvo no dashboard)." }
      : { ok: false, message: `A UTMify recusou (HTTP ${r.status || "sem resposta"}): ${r.error ?? ""}`.slice(0, 300) };
  });

export const listUtmifyLogs = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("utmify_logs").select("id, order_number, destination_label, status, ok, http_status, error, test_mode, created_at").eq("store_id", data.store_id).order("created_at", { ascending: false }).limit(100);
    return rows ?? [];
  });

/** Reenvia pedidos dos últimos 7 dias cujo status ainda não chegou à UTMify. */
export const resyncStoreUtmify = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const { data: rows } = await supabaseAdmin.from("orders").select("id, status, utmify_sent_status, transaction_id")
      .eq("store_id", data.store_id).gte("created_at", since).in("status", ["pago", "aguardando_pagamento"]).limit(300);
    // Inspect each eligible order: the principal may be sent while an additional dashboard is pending.
    const pending = (rows ?? []).filter((r) => r.status === 'pago' || (r.status === 'aguardando_pagamento' && r.transaction_id));
    const { syncUtmifyOrder } = await import("./utmify.server");
    let count = 0;
    for (const r of pending) if (await syncUtmifyOrder(r.id)) count++;
    return { count };
  });

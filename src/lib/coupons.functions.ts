import { cartItemsSchema } from './cart-items';
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdminAuth } from "@/lib/admin-auth-middleware";
import { isValidCouponCode, normalizeCouponCode } from "./coupons";

async function assertAdmin(context: { supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: unknown; error: unknown }> }; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("Acesso restrito ao administrador.");
}

/** Cupons da loja escolhida, com quantidade de pedidos pagos que usaram cada um. */
export const listStoreCoupons = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) => z.object({ store_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { data: rows, error } = await context.supabase
      .from("store_coupons")
      .select("id, store_id, code, discount_type, discount_value, min_subtotal, max_uses, once_per_customer, starts_at, expires_at, active, created_at")
      .eq("store_id", data.store_id)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Não foi possível carregar os cupons.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const withUses = await Promise.all((rows ?? []).map(async (r) => {
      const { count } = await supabaseAdmin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("store_id", data.store_id)
        .eq("product_snapshot->coupon->>code", r.code)
        .not("paid_at", "is", null);
      return { ...r, discount_value: Number(r.discount_value), min_subtotal: Number(r.min_subtotal), paid_uses: count ?? 0 };
    }));
    return withUses;
  });

const couponInput = z.object({
  store_id: z.string().uuid(),
  id: z.string().uuid().optional(),
  code: z.string().transform(normalizeCouponCode).refine(isValidCouponCode, "Use de 3 a 30 letras, números, _ ou -."),
  discount_type: z.enum(["percent", "fixed"]),
  discount_value: z.number().positive().max(100000),
  min_subtotal: z.number().min(0).max(1000000).default(0),
  max_uses: z.number().int().positive().max(1000000).nullable().default(null),
  once_per_customer: z.boolean().default(false),
  starts_at: z.string().datetime().nullable().default(null),
  expires_at: z.string().datetime().nullable().default(null),
  active: z.boolean().default(true),
}).refine((c) => c.discount_type !== "percent" || c.discount_value <= 95, { message: "O desconto percentual vai até 95%.", path: ["discount_value"] })
  .refine((c) => !c.starts_at || !c.expires_at || Date.parse(c.expires_at) > Date.parse(c.starts_at), { message: "A data final precisa ser depois do início.", path: ["expires_at"] });

export const saveStoreCoupon = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) => couponInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { id, store_id, ...fields } = data;
    const query = id
      ? context.supabase.from("store_coupons").update(fields).eq("id", id).eq("store_id", store_id).select("id").single()
      : context.supabase.from("store_coupons").insert({ store_id, ...fields }).select("id").single();
    const { data: saved, error } = await query;
    if (error) {
      if ((error as { code?: string }).code === "23505") return { ok: false as const, error: "Já existe um cupom com esse código nesta loja." };
      return { ok: false as const, error: "Não foi possível salvar o cupom." };
    }
    return { ok: true as const, id: saved.id as string };
  });

export const deleteStoreCoupon = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) => z.object({ store_id: z.string().uuid(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { error } = await context.supabase.from("store_coupons").delete().eq("id", data.id).eq("store_id", data.store_id);
    if (error) return { ok: false as const, error: "Não foi possível excluir o cupom." };
    return { ok: true as const };
  });

/**
 * Prévia pública do cupom no checkout: confere na loja dona do produto e devolve só o desconto calculado.
 * A cobrança recalcula tudo de novo em createOrder.
 */
export const checkCheckoutCoupon = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    slug: z.string().min(1).max(200),
    store_id: z.string().uuid().optional(),
    items: cartItemsSchema.optional(),
    code: z.string().max(60),
    quantity: z.number().int().min(1).max(99),
    variant: z.record(z.string(), z.string()).default({}),
    addon_id: z.string().uuid().optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: product } = await supabaseAdmin
      .from("products").select("id, slug, title, price, previous_price, stock, active, store_id, variants, variant_combos, sections, media").eq("slug", data.slug).maybeSingle();
    if (!product || !product.active || !product.store_id || (data.store_id && data.store_id !== product.store_id)) return { ok: false as const, error: "Produto indisponível." };
    const { validateCartProducts } = await import('./cart-validation.server');
    const requested = data.items ?? [{ slug: data.slug, quantity: data.quantity, variant: data.variant }];
    if (data.items && (!data.store_id || data.items[0]?.slug !== data.slug)) return { ok: false as const, error: "Revise o carrinho." };
    const rows = data.items ? await supabaseAdmin.from("products").select("id, slug, title, price, previous_price, stock, active, store_id, variants, variant_combos, sections, media").eq("store_id", product.store_id).in("slug", [...new Set(requested.map(i => i.slug))]) : { data: [product], error: null };
    if (rows.error) return { ok: false as const, error: "Não foi possível conferir o carrinho." };
    const checked = validateCartProducts(requested, (rows.data ?? []) as unknown as import('./cart-validation.server').BasketProduct[], product.store_id);
    if (!checked.ok) return checked;
    let productsCents = checked.subtotalCents;
    if (data.addon_id) {
      const { data: store } = await supabaseAdmin.from("store_settings").select("home").eq("id", product.store_id).maybeSingle();
      const offer = (store?.home as { new_checkout?: { offer?: { enabled?: boolean; product_id?: string } } } | null)?.new_checkout?.offer;
      if (!offer?.enabled || offer.product_id !== data.addon_id || checked.items.some(i => i.product_id === data.addon_id)) return { ok: false as const, error: "Oferta adicional indisponível." };
      const { data: addon } = await supabaseAdmin.from("products").select("price, store_id, active, stock, variants").eq("id", data.addon_id).eq("store_id", product.store_id).maybeSingle();
      if (!addon?.active || Number(addon.stock) < 1 || (Array.isArray(addon.variants) && addon.variants.length)) return { ok: false as const, error: "Oferta adicional indisponível." };
      productsCents += Math.round(Number(addon.price) * 100);
    }
    const { resolveStoreCoupon } = await import("./coupons.server");
    const res = await resolveStoreCoupon(supabaseAdmin, product.store_id, data.code, productsCents);
    if (!res.ok) return res;
    return { ok: true as const, code: res.coupon.code, discount_cents: res.discountCents, discount_type: res.coupon.discount_type, discount_value: res.coupon.discount_value };
  });

import { orderCartItems } from './order-extras';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { buildTrackingView, TRACKING_STEPS } from './tracking-view';

const identifierSchema = z.string().trim().min(3).max(120);

function normalizeIdentifier(raw: string): { kind: 'email' | 'document'; value: string } | null {
  const value = raw.trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 120) return { kind: 'email', value };
  const digits = value.replace(/\D/g, '');
  if (digits.length === 11 || digits.length === 14) return { kind: 'document', value: digits };
  return null;
}

async function hashCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(code);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function resolveStore(slug?: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const query = supabaseAdmin.from('store_settings').select('id, name, slug');
  const { data } = slug ? await query.eq('slug', slug).maybeSingle() : await query.order('created_at', { ascending: true }).limit(1).maybeSingle();
  return data;
}

const CODE_TTL_MINUTES = 15;
const MAX_CODES_PER_HOUR = 3;
const MAX_VERIFY_ATTEMPTS = 5;

/** Solicita um código de verificação. Resposta sempre genérica: nunca revela se o identificador possui pedido. */
export const requestTrackingCode = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => z.object({ identifier: identifierSchema, store_slug: z.string().max(80).optional() }).parse(input))
  .handler(async ({ data }) => {
    const parsed = normalizeIdentifier(data.identifier);
    if (!parsed) return { ok: false as const, reason: 'invalid_identifier' as const };
    const store = await resolveStore(data.store_slug);
    if (!store) return { ok: false as const, reason: 'store_not_found' as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');

    // Limite de envios por identificador (proteção contra consultas automatizadas).
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from('tracking_verifications')
      .select('id', { count: 'exact', head: true })
      .eq('identifier', parsed.value)
      .gte('created_at', since);
    if ((count ?? 0) >= MAX_CODES_PER_HOUR) return { ok: false as const, reason: 'rate_limited' as const };

    // Localiza pedidos reais do identificador sem expor o resultado na resposta.
    const column = parsed.kind === 'email' ? 'email' : 'document';
    const { data: orders } = await supabaseAdmin
      .from('orders')
      .select('id, customer')
      .eq('store_id', store.id)
      .filter(`customer->>${column}`, 'eq', parsed.value)
      .order('created_at', { ascending: false })
      .limit(5);

    const orderList = orders ?? [];
    const recipient = parsed.kind === 'email'
      ? parsed.value
      : (() => {
          const withEmail = orderList.find((o) => typeof (o.customer as Record<string, unknown>)?.['email'] === 'string');
          return withEmail ? String((withEmail.customer as Record<string, unknown>)['email']).toLowerCase() : null;
        })();

    if (orderList.length > 0 && recipient) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const codeHash = await hashCode(code);
      const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();
      const { data: verification, error } = await supabaseAdmin
        .from('tracking_verifications')
        .insert({ store_id: store.id, identifier: parsed.value, code_hash: codeHash, expires_at: expiresAt } as never)
        .select('id')
        .single();
      if (error || !verification) return { ok: false as const, reason: 'unavailable' as const };

      try {
        const { sendTransactionalEmail } = await import('./transactional-email.server');
        const storeName = String(store.name ?? 'Loja');
        const safeName = storeName.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
        await sendTransactionalEmail({
          to: recipient, fromName: storeName,
          subject: `Seu código de verificação — ${storeName}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px"><h2>Código de verificação</h2><p>Use o código abaixo para acompanhar seu pedido em ${safeName}. Ele expira em ${CODE_TTL_MINUTES} minutos.</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold">${code}</p><p>Se você não solicitou este código, ignore este e-mail.</p></div>`,
          text: `Seu código de verificação em ${storeName}: ${code} (expira em ${CODE_TTL_MINUTES} minutos).`,
          idempotencyKey: `tracking-code-${verification.id}`,
        });
      } catch {
        return { ok: false as const, reason: 'email_unavailable' as const };
      }
    }

    // Resposta uniforme: não revela se existe pedido para o identificador.
    return { ok: true as const };
  });

/** Confere o código e devolve apenas dados seguros do pedido (sem endereço, CPF ou telefone). */
export const verifyTrackingCode = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) =>
    z.object({ identifier: identifierSchema, code: z.string().trim().regex(/^\d{6}$/), store_slug: z.string().max(80).optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const parsed = normalizeIdentifier(data.identifier);
    if (!parsed) return { ok: false as const, reason: 'invalid' as const };
    const store = await resolveStore(data.store_slug);
    if (!store) return { ok: false as const, reason: 'invalid' as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');

    const { data: verification } = await supabaseAdmin
      .from('tracking_verifications')
      .select('id, code_hash, expires_at, attempts, consumed_at')
      .eq('store_id', store.id)
      .eq('identifier', parsed.value)
      .is('consumed_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const fail = async (id?: string, attempts?: number) => {
      if (id) await supabaseAdmin.from('tracking_verifications').update({ attempts: (attempts ?? 0) + 1 } as never).eq('id', id);
      return { ok: false as const, reason: 'invalid' as const };
    };

    if (!verification) return fail();
    if (verification.consumed_at || new Date(verification.expires_at).getTime() < Date.now()) return fail();
    if ((verification.attempts ?? 0) >= MAX_VERIFY_ATTEMPTS) return { ok: false as const, reason: 'rate_limited' as const };
    if ((await hashCode(data.code)) !== verification.code_hash) return fail(verification.id, verification.attempts);

    await supabaseAdmin.from('tracking_verifications').update({ consumed_at: new Date().toISOString() } as never).eq('id', verification.id);

    const column = parsed.kind === 'email' ? 'email' : 'document';
    const { data: orders } = await supabaseAdmin
      .from('orders')
      .select('id, order_number, status, paid_at, total, created_at, product_snapshot')
      .eq('store_id', store.id)
      .filter(`customer->>${column}`, 'eq', parsed.value)
      .order('created_at', { ascending: false })
      .limit(5);

    const result = [];
    for (const order of orders ?? []) {
      const { data: shipment } = await supabaseAdmin
        .from('order_shipments')
        .select('send_status, delivery_status, tracking_code, provider, updated_at')
        .eq('order_id', order.id)
        .maybeSingle();
      const snapshot = (order.product_snapshot ?? {}) as Record<string, unknown>;
      const view = buildTrackingView(
        { status: order.status, paid_at: order.paid_at },
        shipment ? { send_status: shipment.send_status, delivery_status: shipment.delivery_status, tracking_code: shipment.tracking_code, provider: shipment.provider, updated_at: shipment.updated_at } : null,
      );
      result.push({
        order_number: order.order_number,
        created_at: order.created_at,
        total: order.total,
        product_title: orderCartItems(snapshot).length ? orderCartItems(snapshot).map(i => `${i.quantity}× ${i.title}`).join(' + ') : String(snapshot['title'] ?? snapshot['name'] ?? 'Produto'),
        steps: TRACKING_STEPS,
        view,
      });
    }
    return { ok: true as const, orders: result };
  });

/** Lista as integrações de rastreamento encontradas (painel administrativo, somente admin). */
export const listTrackingIntegrations = createServerFn({ method: 'POST' })
  .middleware([requireAdminAuth])
  .inputValidator((input: unknown) => z.object({ store_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError || !admin) throw new Error('Acesso restrito ao administrador.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: shipments } = await supabaseAdmin
      .from('order_shipments')
      .select('provider, send_status, updated_at')
      .eq('store_id', data.store_id)
      .order('updated_at', { ascending: false })
      .limit(200);
    const providers = new Map<string, { provider: string; shipments: number; last_update: string | null }>();
    for (const row of shipments ?? []) {
      const entry = providers.get(row.provider) ?? { provider: row.provider, shipments: 0, last_update: null };
      entry.shipments += 1;
      if (!entry.last_update) entry.last_update = row.updated_at;
      providers.set(row.provider, entry);
    }
    return { ok: true as const, providers: Array.from(providers.values()) };
  });

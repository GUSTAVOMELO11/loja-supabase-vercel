import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/admin-auth-middleware';
import { checkReviewPurchase } from '@/lib/product-custom-page';

/**
 * Selo "Comprador verificado": confere um pedido real (pago, desta loja e deste produto, mesmo primeiro nome).
 * Só administradores; lê pedidos com as permissões do próprio usuário e não devolve dados pessoais.
 */
export const verifyReviewPurchase = createServerFn({ method: 'POST' })
  .middleware([requireAdminAuth])
  .inputValidator((input: unknown) => z.object({
    store_id: z.string().uuid(),
    product_id: z.string().uuid(),
    order_number: z.string().trim().min(1).max(40).transform(v => v.replace(/^#/, '').trim()),
    name: z.string().max(80),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError || !admin) throw new Error('Acesso restrito ao administrador.');
    const { data: row, error } = await context.supabase
      .from('orders')
      .select('id, store_id, product_id, product_snapshot, status, customer, paid_at')
      .eq('store_id', data.store_id)
      .eq('order_number', data.order_number)
      .maybeSingle();
    if (error) throw new Error('Não foi possível consultar o pedido.');
    const order = row ? {
      id: row.id, store_id: row.store_id, product_id: row.product_id, product_snapshot: row.product_snapshot, status: row.status,
      customer_name: String((row.customer as { name?: unknown } | null)?.name ?? ''),
    } : null;
    const result = checkReviewPurchase(order, data.store_id, data.product_id, data.name);
    return result === 'ok' && order
      ? { ok: true as const, order_id: order.id, paid_at: row?.paid_at ?? null }
      : { ok: false as const, reason: result };
  });

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]>, from: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: db.from } }));
import { loadUtmifySettings, syncUtmifyOrder } from './utmify.server';

/** Store-filtered, unique-claim mock. No live API or database access. */
beforeEach(() => {
  vi.clearAllMocks();
  db.tables = {
    orders: [{ id: 'fixture-order', order_number: 'fixture-number', store_id: 'fixture-store', status: 'pago', created_at: new Date().toISOString(), paid_at: null, payment_method: 'pix', transaction_id: 'fixture-tx', product_id: 'fixture-product', quantity: 1, unit_price: 25, total: 25, customer: {}, product_snapshot: {}, meta_attribution: {}, tracking_params: {}, utmify_sent_status: null, payment: {} }],
    store_utmify_settings: [{ store_id: 'fixture-store', enabled: true, api_token: 'fixture-primary', extra_pixels: [{ pixel_id: 'pixel-extra', label: 'Dashboard B', enabled: true, script_src: 'https://cdn.utmify.com.br/scripts/pixel/pixel.js' }] }],
    utmify_dashboard_credentials: [{ store_id: 'fixture-store', pixel_id: 'pixel-extra', api_token: 'fixture-extra' }, { store_id: 'foreign-store', pixel_id: 'pixel-extra', api_token: 'fixture-foreign' }],
    utmify_dashboard_deliveries: [], utmify_logs: [],
  };
  db.from.mockImplementation((table: string) => {
    let operation = 'select'; let payload: Record<string, unknown> = {}; const filters: [string, unknown][] = [];
    const execute = () => {
      const rows = db.tables[table] ?? [];
      const matches = rows.filter((row) => filters.every(([key, value]) => row[key] === value));
      if (operation === 'insert') {
        if (table === 'utmify_dashboard_deliveries' && rows.some((row) => ['store_id', 'order_id', 'pixel_id', 'status'].every((key) => row[key] === payload[key]))) return { data: null, error: { code: '23505' } };
        const inserted = { ...(table === 'utmify_dashboard_deliveries' ? { state: 'sending' } : {}), ...payload }; rows.push(inserted);
        return { data: [inserted], error: null };
      }
      if (operation === 'update') matches.forEach((row) => Object.assign(row, payload));
      return { data: matches.map((row) => ({ ...row })), error: null };
    };
    const chain = {
      select: (_fields?: string) => chain,
      eq: (key: string, value: unknown) => { filters.push([key, value]); return chain; },
      is: (key: string, value: unknown) => { filters.push([key, value]); return chain; },
      update: (values: Record<string, unknown>) => { operation = 'update'; payload = values; return chain; },
      insert: (values: Record<string, unknown>) => { operation = 'insert'; payload = values; return chain; },
      maybeSingle: async () => { const result = execute(); return { ...result, data: result.data?.[0] ?? null }; },
      then: (resolve: (value: ReturnType<typeof execute>) => unknown) => Promise.resolve(execute()).then(resolve),
    };
    return chain;
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('sincronização real do código UTMify com serviços simulados', () => {
  it('principal e adicional recebem o mesmo pedido, sem API da outra loja, e F5/repetição não duplica', async () => {
    const request = vi.fn().mockResolvedValue(new Response('{}', { status: 200 })); vi.stubGlobal('fetch', request);
    await syncUtmifyOrder('fixture-order');
    expect(request).toHaveBeenCalledTimes(2);
    const tokens = request.mock.calls.map((call) => call[1]?.headers?.['x-api-token']);
    expect(tokens.sort()).toEqual(['fixture-extra', 'fixture-primary']);
    expect(request.mock.calls.map((call) => JSON.parse(call[1]?.body ?? '{}').commission.totalPriceInCents)).toEqual([2500, 2500]);
    expect(db.tables['utmify_dashboard_deliveries']?.[0]).toMatchObject({ store_id: 'fixture-store', pixel_id: 'pixel-extra', status: 'paid', state: 'sent' });
    expect(await syncUtmifyOrder('fixture-order')).toBe(false);
    expect(request).toHaveBeenCalledTimes(2);
  });
  it('a principal já enviada não impede envio da API adicional recém-cadastrada', async () => {
    const order = db.tables['orders']?.[0]; if (!order) throw new Error('Missing fixture'); order['utmify_sent_status'] = 'paid';
    const request = vi.fn().mockResolvedValue(new Response('{}', { status: 200 })); vi.stubGlobal('fetch', request);
    await syncUtmifyOrder('fixture-order');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[1]?.headers?.['x-api-token']).toBe('fixture-extra');
  });
  it('somente a adicional que falhou é repetida, mantendo principal enviada', async () => {
    const request = vi.fn().mockImplementation(async (_url: string, options: { headers: Record<string, string> }) => new Response('{}', { status: options.headers['x-api-token'] === 'fixture-extra' ? 400 : 200 })); vi.stubGlobal('fetch', request);
    await syncUtmifyOrder('fixture-order');
    expect(db.tables['orders']?.[0]?.['utmify_sent_status']).toBe('paid');
    expect(db.tables['utmify_dashboard_deliveries']?.[0]?.['state']).toBe('failed');
    request.mockResolvedValue(new Response('{}', { status: 200 }));
    await syncUtmifyOrder('fixture-order');
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls[2]?.[1]?.headers?.['x-api-token']).toBe('fixture-extra');
  });
  it('carregamento das credenciais adicionais filtra explicitamente a loja', async () => {
    const settings = await loadUtmifySettings('fixture-store');
    expect(settings?.dashboard_tokens).toEqual({ 'pixel-extra': 'fixture-extra' });
    expect(await loadUtmifySettings('missing-store')).toBeNull();
  });
});
import { describe, expect, it, vi, afterEach } from 'vitest';
import { additionalDestinations, dashboardCoversOrder, dispatchAdditionalDashboards, nextDashboardToken, shouldClaimDashboard, type DashboardDelivery, type DashboardStatus } from './utmify-dashboards.server';
import { postUtmify } from './utmify.server';

afterEach(() => vi.unstubAllGlobals());

describe('dashboards independentes UTMify', () => {
  const pixels = [
    { pixel_id: 'pixel-a', label: 'Dashboard A', enabled: true },
    { pixel_id: 'pixel-b', label: 'Dashboard B', enabled: true },
  ];
  it('cada pixel adicional usa sua própria API, sem herdar a principal', () => {
    expect(additionalDestinations('fixture-primary', pixels, { 'pixel-a': 'fixture-a', 'pixel-b': 'fixture-b' }))
      .toEqual([{ ...pixels[0], token: 'fixture-a' }, { ...pixels[1], token: 'fixture-b' }].map(({ enabled: _, ...destination }) => destination));
    expect(additionalDestinations('fixture-primary', pixels, {})).toEqual([]);
  });
  it('pixels desativados não recebem vendas', () => {
    expect(additionalDestinations('fixture-primary', pixels.map((x) => ({ ...x, enabled: false })), { 'pixel-a': 'fixture-a' })).toEqual([]);
  });
  it('uma API repetida na principal ou adicionais recebe apenas um envio', () => {
    expect(additionalDestinations('fixture-primary', pixels, { 'pixel-a': 'fixture-primary', 'pixel-b': 'fixture-primary' })).toEqual([]);
    expect(additionalDestinations('fixture-primary', pixels, { 'pixel-a': 'fixture-other', 'pixel-b': 'fixture-other' })).toHaveLength(1);
  });
  it('campo vazio preserva, preenchido troca e remoção explícita apaga a API', () => {
    expect(nextDashboardToken({ api_token: '' }, 'fixture-saved')).toBe('fixture-saved');
    expect(nextDashboardToken({ api_token: ' fixture-new ' }, 'fixture-saved')).toBe('fixture-new');
    expect(nextDashboardToken({ api_token: '', clear_api_token: true }, 'fixture-saved')).toBeNull();
    expect(nextDashboardToken({}, undefined)).toBeNull();
  });
  it('um envio bem-sucedido ou em andamento não é repetido', () => {
    expect(shouldClaimDashboard('paid', [{ status: 'paid', state: 'sent' }])).toBe(false);
    expect(shouldClaimDashboard('paid', [{ status: 'paid', state: 'sending' }])).toBe(false);
    expect(shouldClaimDashboard('paid', [{ status: 'paid', state: 'failed' }])).toBe(true);
  });
  it('Pix gerado não sobrescreve pago, nem pago sobrescreve reembolsado', () => {
    expect(shouldClaimDashboard('waiting_payment', [{ status: 'paid', state: 'sent' }])).toBe(false);
    expect(shouldClaimDashboard('paid', [{ status: 'refunded', state: 'failed' }])).toBe(false);
    expect(shouldClaimDashboard('paid', [{ status: 'waiting_payment', state: 'sent' }])).toBe(true);
  });
  it('a falha de uma dashboard não impede outra e só a falha é reenviada', async () => {
    const destinations = additionalDestinations('fixture-primary', pixels, { 'pixel-a': 'fixture-a', 'pixel-b': 'fixture-b' });
    const rows = new Map<string, DashboardDelivery[]>();
    const send = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue({ ok: true, status: 200 });
    const port = {
      claim: async (destination: { pixel_id: string }, status: DashboardStatus) => {
        const history = rows.get(destination.pixel_id) ?? [];
        if (!shouldClaimDashboard(status, history)) return false;
        rows.set(destination.pixel_id, [{ status, state: 'sending' }]); return true;
      },
      send,
      finish: async (destination: { pixel_id: string }, status: DashboardStatus, result: { ok: boolean }) => {
        rows.set(destination.pixel_id, [{ status, state: result.ok ? 'sent' : 'failed' }]);
      },
    };
    expect(await dispatchAdditionalDashboards(destinations, 'paid', port)).toBe(true);
    expect(rows.get('pixel-a')?.[0]?.state).toBe('failed');
    expect(rows.get('pixel-b')?.[0]?.state).toBe('sent');
    await dispatchAdditionalDashboards(destinations, 'paid', port);
    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[2]?.[0]?.pixel_id).toBe('pixel-a');
    expect(await dispatchAdditionalDashboards(destinations, 'paid', port)).toBe(false);
  });
  it('respostas do provedor não expõem credenciais e redirects não são seguidos', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('fixture-echoed-token', { status: 302 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await postUtmify('fixture-api', {});
    expect(result.error).not.toContain('fixture-echoed-token');
    expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe('manual');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
describe('separação por produto', () => {
  const LAVA = '11111111-1111-4111-8111-111111111111', MINI = '22222222-2222-4222-8222-222222222222';
  const pixels = [{ pixel_id: 'px120', label: '120k mês', enabled: true, product_ids: [MINI] }];
  it('venda da lava-louças não vai para a dashboard da mini máquina', () => {
    expect(additionalDestinations('main', pixels, { px120: 'tok' }, [LAVA])).toEqual([]);
  });
  it('venda da mini máquina vai para a dashboard dela', () => {
    expect(additionalDestinations('main', pixels, { px120: 'tok' }, [MINI]).map((d) => d.pixel_id)).toEqual(['px120']);
  });
  it('principal com lava-louças marcada ignora a mini máquina; sem seleção recebe tudo', () => {
    expect(dashboardCoversOrder([LAVA], [MINI])).toBe(false);
    expect(dashboardCoversOrder([LAVA], [LAVA])).toBe(true);
    expect(dashboardCoversOrder([], [MINI])).toBe(true);
  });
});

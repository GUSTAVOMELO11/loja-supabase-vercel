import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendTransactionalEmail } from './transactional-email.server';
const request = { to: 'buyer@example.com', fromName: 'Nova Loja', subject: 'Código', html: '<p>123456</p>', text: '123456', idempotencyKey: 'tracking-code-test' };
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe('e-mail independente de hospedagem', () => {
  beforeEach(() => { vi.stubEnv('RESEND_API_KEY', ''); vi.stubEnv('EMAIL_FROM', ''); });
  it('never sends a request before the new sender and key are configured', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    await expect(sendTransactionalEmail(request)).rejects.toThrow('não configurado');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('sends the same verification content with a server-only key and idempotency token', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_local_test_only'); vi.stubEnv('EMAIL_FROM', 'tracking@example.com');
    const fetcher = vi.fn().mockResolvedValue({ ok: true }); vi.stubGlobal('fetch', fetcher);
    await sendTransactionalEmail(request);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.headers['Idempotency-Key']).toBe(request.idempotencyKey);
    expect(JSON.parse(options.body)).toMatchObject({ to: [request.to], html: request.html, text: request.text, from: 'Nova Loja <tracking@example.com>' });
    expect(options.body).not.toContain('re_local_test_only');
  });
  it('does not return provider credentials or raw API errors on failure', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_local_test_only'); vi.stubEnv('EMAIL_FROM', 'tracking@example.com');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(sendTransactionalEmail(request)).rejects.toThrow('Não foi possível enviar');
  });
});

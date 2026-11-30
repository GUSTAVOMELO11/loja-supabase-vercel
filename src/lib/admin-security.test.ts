import { describe, expect, it, vi } from 'vitest';
import { adminPasswordError, cleanAuthenticatorCode, requireAdminMfaClaim } from './admin-security';

describe('administrative security rules', () => {
  it('rejects missing, unauthenticated and password-only claims', () => {
    for (const claims of [{}, { sub: '' }, { sub: 'admin' }, { sub: 'admin', aal: 'aal1' }, { sub: 'admin', aal: 'aal3' }]) {
      expect(() => requireAdminMfaClaim(claims)).toThrow();
    }
    expect(() => requireAdminMfaClaim({ sub: 'admin', aal: 'aal2' })).not.toThrow();
  });
  it('requires a long confirmed new password without trimming or changing it', () => {
    expect(adminPasswordError('short', 'short')).toMatch(/12/);
    expect(adminPasswordError('uma senha longa exclusiva', 'outra senha')).toMatch(/coincidem/);
    expect(adminPasswordError('x'.repeat(129), 'x'.repeat(129))).toMatch(/128/);
    expect(adminPasswordError(' uma senha longa exclusiva ', ' uma senha longa exclusiva ')).toBeNull();
    expect(cleanAuthenticatorCode('12 3a45-67')).toBe('123456');
  });
});

vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: { options: {} } }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn() }));
import { requireAdminAuth } from './admin-auth-middleware';
type Gate = (args: { context: { claims: { sub: string; aal?: string } }; next: () => Promise<unknown> }) => Promise<unknown>;
describe('server middleware before admin handlers', () => {
  it('does not run a handler for an aal1 request, even with an admin subject', async () => {
    const next = vi.fn().mockResolvedValue('protected data');
    const gate = requireAdminAuth.options.server as unknown as Gate;
    await expect(gate({ context: { claims: { sub: 'admin', aal: 'aal1' } }, next })).rejects.toThrow(/autenticador/);
    expect(next).not.toHaveBeenCalled();
    await expect(gate({ context: { claims: { sub: 'admin', aal: 'aal2' } }, next })).resolves.toBe('protected data');
    expect(next).toHaveBeenCalledOnce();
  });
});

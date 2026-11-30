import { beforeEach, describe, expect, it, vi } from 'vitest';
const api = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), assurance: vi.fn(), list: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: api.rpc, auth: { getUser: api.getUser, mfa: { getAuthenticatorAssuranceLevel: api.assurance, listFactors: api.list } } } }));
import { readAdminSession } from './admin-session';
beforeEach(() => {
  vi.clearAllMocks();
  api.getUser.mockResolvedValue({ data: { user: { id: 'owner', email: 'owner@example.com' } }, error: null });
  api.rpc.mockResolvedValue({ data: true, error: null });
  api.assurance.mockResolvedValue({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null });
  api.list.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
});
describe('admin login transitions', () => {
  it('denies unauthorized accounts before loading or enrolling MFA', async () => {
    api.rpc.mockResolvedValue({ data: false, error: null });
    expect(await readAdminSession()).toEqual({ kind: 'denied' });
    expect(api.assurance).not.toHaveBeenCalled();
    expect(api.list).not.toHaveBeenCalled();
  });
  it('requires enrollment for the authorized owner without a factor', async () => {
    expect(await readAdminSession()).toMatchObject({ kind: 'enroll', user: { id: 'owner' } });
  });
  it('requires an existing verified factor after password or Google login', async () => {
    api.list.mockResolvedValue({ data: { totp: [{ id: 'factor', status: 'verified' }, { id: 'pending', status: 'unverified' }] }, error: null });
    expect(await readAdminSession()).toMatchObject({ kind: 'challenge', factors: [{ id: 'factor' }] });
  });
  it('opens the panel only for an authorized aal2 session', async () => {
    api.assurance.mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
    expect(await readAdminSession()).toMatchObject({ kind: 'ready' });
    api.rpc.mockResolvedValue({ data: false, error: null });
    expect(await readAdminSession()).toEqual({ kind: 'denied' });
  });
  it('fails closed on role and MFA errors and redirects signed-out users to login', async () => {
    api.rpc.mockResolvedValueOnce({ data: true, error: new Error('backend error') });
    await expect(readAdminSession()).rejects.toThrow(/permissão/);
    api.assurance.mockResolvedValueOnce({ data: null, error: new Error('backend error') });
    await expect(readAdminSession()).rejects.toThrow(/segurança/);
    api.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect(await readAdminSession()).toEqual({ kind: 'signed_out' });
  });
});

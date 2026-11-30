import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { applySupabaseServerEnvironment, resolveSupabaseEnvironment } from './supabase-env.server';
const good = { VITE_SUPABASE_URL: 'https://new-store-only.supabase.co', SUPABASE_URL: 'https://new-store-only.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only' };
const check = (extra: Record<string, string> = {}) => spawnSync(process.execPath, ['scripts/check-deployment.mjs'], { env: { ...process.env, ...good, ...extra }, encoding: 'utf8' });
describe('isolamento da cópia', () => {
  it('accepts a new backend using only its public browser key', () => expect(check().status).toBe(0));
  it('refuses the original backend before building', () => expect(check({ SUPABASE_URL: 'https://pzncbebzmkttvfrxthch.supabase.co' }).status).not.toBe(0));
  it('refuses different server/browser projects', () => expect(check({ SUPABASE_URL: 'https://different-new-store.supabase.co' }).status).not.toBe(0));
  it('refuses a service key exposed through a VITE variable', () => expect(check({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test_only', SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test_only' }).status).not.toBe(0));
  it('accepts the three variables provided by the official integration', () => {
    expect(check({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_SECRET_KEY: 'sb_secret_test_only' }).status).toBe(0);
  });
  it('never uses the integration secret as a missing public key', () => {
    expect(check({ VITE_SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_PUBLISHABLE_KEY: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '', SUPABASE_ANON_KEY: '', SUPABASE_SECRET_KEY: 'sb_secret_test_only' }).status).not.toBe(0);
  });
  it('normalizes native integration names only on the server', () => {
    const env: Record<string, string | undefined> = { SUPABASE_URL: good.SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: good.SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY: 'sb_secret_test_only' };
    applySupabaseServerEnvironment(env);
    expect(env['SUPABASE_SERVICE_ROLE_KEY']).toBe('sb_secret_test_only');
    expect(env['VITE_SUPABASE_PUBLISHABLE_KEY']).toBeUndefined();
    expect(resolveSupabaseEnvironment(env).browserKey).toBe(good.SUPABASE_PUBLISHABLE_KEY);
  });
  it('preserves explicit service-role configuration and leaves missing values unset', () => {
    const empty: Record<string, string | undefined> = {};
    applySupabaseServerEnvironment(empty);
    expect(empty).toEqual({});
    expect(resolveSupabaseEnvironment({ SUPABASE_SERVICE_ROLE_KEY: 'legacy-server-only', SUPABASE_SECRET_KEY: 'sb_secret_test_only' }).serviceKey).toBe('legacy-server-only');
  });
});

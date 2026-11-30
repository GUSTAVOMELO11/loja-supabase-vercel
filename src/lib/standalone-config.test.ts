import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
const good = { VITE_SUPABASE_URL: 'https://new-store-only.supabase.co', SUPABASE_URL: 'https://new-store-only.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only' };
const check = (extra: Record<string, string> = {}) => spawnSync(process.execPath, ['scripts/check-deployment.mjs'], { env: { ...process.env, ...good, ...extra }, encoding: 'utf8' });
describe('isolamento da cópia', () => {
  it('accepts a new backend using only its public browser key', () => expect(check().status).toBe(0));
  it('refuses the original backend before building', () => expect(check({ SUPABASE_URL: 'https://pzncbebzmkttvfrxthch.supabase.co' }).status).not.toBe(0));
  it('refuses different server/browser projects', () => expect(check({ SUPABASE_URL: 'https://different-new-store.supabase.co' }).status).not.toBe(0));
  it('refuses a service key exposed through a VITE variable', () => expect(check({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test_only', SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test_only' }).status).not.toBe(0));
});

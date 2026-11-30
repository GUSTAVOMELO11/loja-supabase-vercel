// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type ConfigEnv } from 'vite';
import { resolveSupabaseEnvironment } from './src/lib/supabase-env.server';

export default (env: ConfigEnv) => {
  const { browserUrl, browserKey } = resolveSupabaseEnvironment({ ...loadEnv(env.mode, process.cwd(), ''), ...process.env });
  return defineConfig({
    nitro: { preset: "vercel" },
    vite: {
      // An old rendered page must never survive a deployment with new asset URLs.
      define: {
        __STOREFRONT_CACHE_BUILD__: JSON.stringify(new Date().toISOString()),
        ...(browserUrl ? { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(browserUrl) } : {}),
        ...(browserKey ? { 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(browserKey) } : {}),
      },
    },
    tanstackStart: {
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      // nitro/vite builds from this
      server: { entry: "server" },
    },
  })(env);
};

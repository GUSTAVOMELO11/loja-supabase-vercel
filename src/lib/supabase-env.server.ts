type Environment = Record<string, string | undefined>;

// Support the official Vercel integration without changing generated SDK files.
// Only browserUrl/browserKey may be embedded in the client build.
export function resolveSupabaseEnvironment(env: Environment) {
  const read = (...keys: string[]) => keys.map(key => env[key]?.trim()).find(Boolean);
  const browserUrl = read('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL');
  const browserKey = read('VITE_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY');
  return {
    browserUrl,
    browserKey,
    serverUrl: read('SUPABASE_URL') || browserUrl,
    serverPublicKey: read('SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY') || browserKey,
    serviceKey: read('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'),
  };
}

export function applySupabaseServerEnvironment(env: Environment) {
  const resolved = resolveSupabaseEnvironment(env);
  if (resolved.serverUrl) env['SUPABASE_URL'] = resolved.serverUrl;
  if (resolved.serverPublicKey) env['SUPABASE_PUBLISHABLE_KEY'] = resolved.serverPublicKey;
  if (resolved.serviceKey) env['SUPABASE_SERVICE_ROLE_KEY'] = resolved.serviceKey;
}

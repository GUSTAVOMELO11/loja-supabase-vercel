import fs from 'node:fs';
const protectedHosts = JSON.parse(fs.readFileSync(new URL('../standalone/protected-backends.json', import.meta.url)));
const value = k => process.env[k]?.trim();
const browserUrl = value('VITE_SUPABASE_URL'), serverUrl = value('SUPABASE_URL');
for (const [key, raw] of [['VITE_SUPABASE_URL', browserUrl], ['SUPABASE_URL', serverUrl]]) {
  if (!raw) throw new Error(`Configure ${key} com o projeto Supabase novo.`);
  const url = new URL(raw);
  if (url.protocol !== 'https:' || protectedHosts.includes(url.hostname)) throw new Error(`${key} deve apontar para o Supabase novo, nunca para a loja original.`);
}
if (new URL(browserUrl).origin !== new URL(serverUrl).origin) throw new Error('URLs Supabase do navegador e servidor devem apontar para o mesmo projeto novo.');
const browserKey = value('VITE_SUPABASE_PUBLISHABLE_KEY'), serverPublicKey = value('SUPABASE_PUBLISHABLE_KEY');
if (!browserKey || browserKey !== serverPublicKey) throw new Error('Configure a mesma chave pública nova em VITE_SUPABASE_PUBLISHABLE_KEY e SUPABASE_PUBLISHABLE_KEY.');
let publicKey = browserKey.startsWith('sb_publishable_');
try { publicKey ||= JSON.parse(Buffer.from(browserKey.split('.')[1] || '', 'base64url').toString()).role === 'anon'; } catch {}
if (!publicKey) throw new Error('A chave VITE deve ser pública (anon/publishable), nunca uma chave de serviço.');
console.log('Configuração de build isolada da loja original.');

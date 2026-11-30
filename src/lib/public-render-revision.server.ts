/** Only public catalog timestamps enter the render key. No orders or credentials. */
export const CACHED_STOREFRONT_ID = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
export type PublicRenderPage = { kind: 'home' } | { kind: 'product' | 'collection'; slug: string };

type Stamp = { id: string; updated_at: string };
type StoreStamp = Stamp & { active: boolean; pages: Stamp[]; products?: (Stamp & { active: boolean })[] };
const stamp = (value: unknown): value is Stamp => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Stamp>;
  return typeof row.id === 'string' && row.id.length > 0 && typeof row.updated_at === 'string' && Number.isFinite(Date.parse(row.updated_at));
};
const stamps = (values: unknown): values is Stamp[] => Array.isArray(values) && values.length < 1000 && values.every(stamp);
const ordered = (values: Stamp[]) => values.map(row => [row.id, row.updated_at]).sort(([a], [b]) => a!.localeCompare(b!));

/** One small, anonymous read validates edits across workers/regions before every hit.
 * updated_at is maintained by the existing database triggers. Published page IDs
 * also cover deletions; drafts do not participate. Failed validation skips cache. */
export async function publicRenderRevision(page: PublicRenderPage): Promise<string | null> {
  const base = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!base || !key) return null;
  try {
    const product = page.kind === 'product';
    const url = new URL(`/rest/v1/${product ? 'products' : 'store_settings'}`, base);
    if (product) {
      url.searchParams.set('select', 'id,store_id,updated_at,store:store_settings!products_store_id_fkey(id,updated_at,active,pages:store_pages(id,updated_at))');
      url.searchParams.set('slug', `eq.${page.slug}`);
    } else {
      url.searchParams.set('select', 'id,updated_at,active,products(id,active,updated_at),pages:store_pages(id,updated_at)');
      if (page.kind === 'collection') url.searchParams.set('slug', 'eq.nova-loja');
      // Mirrors the home resolver: default active store, then oldest active store.
      else url.searchParams.set('order', 'is_default.desc,created_at.asc');
    }
    url.searchParams.set('active', 'eq.true');
    url.searchParams.set('limit', '1');
    const headers = new Headers({ apikey: key, 'cache-control': 'no-cache', accept: 'application/json' });
    if (!key.startsWith('sb_')) headers.set('authorization', `Bearer ${key}`);
    // Workers support manual/follow, not redirect:error. A redirect stays an
    // unsuccessful revision check; the public API key is never forwarded.
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(1500), redirect: 'manual' });
    if (!response.ok) return null;
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length !== 1 || !stamp(rows[0])) return null;
    const row = rows[0] as Stamp & { store_id?: string; store?: StoreStamp };
    const store = (product ? row.store : row) as StoreStamp | undefined;
    if (!stamp(store) || store.id !== CACHED_STOREFRONT_ID || store.active !== true || !stamps(store.pages)) return null;
    let catalog: unknown;
    if (product) {
      if (row.store_id !== store.id) return null;
      catalog = [row.id, row.updated_at];
    } else {
      if (!stamps(store.products)) return null;
      catalog = ordered(store.products);
    }
    const manifest = JSON.stringify([store.id, store.updated_at, ordered(store.pages), catalog]);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(manifest));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

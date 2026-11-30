export type DocumentCache = {
  match: (key: Request) => Promise<Response | undefined>;
  put: (key: Request, value: Response) => Promise<void>;
};
type SavedDocument = { body: ArrayBuffer; headers: Headers; status: number; expires: number };

/** Bounded, process-local copies are also available when a hosting runtime
 * exposes Cache API but refuses operations. Only withStorefrontCache can admit
 * documents; it validates the live catalog revision before every lookup. */
export function createDocumentMemoryCache(now = Date.now): DocumentCache {
  const entries = new Map<string, SavedDocument>();
  let bytes = 0;
  const remove = (key: string) => {
    const old = entries.get(key);
    if (old) bytes -= old.body.byteLength;
    entries.delete(key);
  };
  return {
    async match(key) {
      const saved = entries.get(key.url);
      if (!saved) return undefined;
      if (saved.expires <= now()) { remove(key.url); return undefined; }
      entries.delete(key.url); entries.set(key.url, saved);
      return new Response(saved.body.slice(0), { status: saved.status, headers: new Headers(saved.headers) });
    },
    async put(key, response) {
      const body = await response.arrayBuffer();
      remove(key.url);
      if (body.byteLength > 1024 * 1024) return;
      entries.set(key.url, { body, status: response.status, headers: new Headers(response.headers), expires: now() + 3600_000 });
      bytes += body.byteLength;
      while (entries.size > 16 || bytes > 4 * 1024 * 1024) remove(entries.keys().next().value!);
    },
  };
}

/** A failed shared cache never prevents reuse of an admitted local copy. */
export function layeredDocumentCache(memory: DocumentCache, edge?: DocumentCache): DocumentCache {
  let edgeAvailable = !!edge;
  const label = (response: Response, storage: 'memory' | 'edge') => {
    const headers = new Headers(response.headers);
    headers.set('X-Storefront-Cache-Storage', storage);
    return new Response(response.body, { status: response.status, headers });
  };
  return {
    async match(key) {
      const local = await memory.match(key);
      if (local) return label(local, 'memory');
      if (edgeAvailable) {
        try {
          const hit = await edge!.match(key);
          if (hit) return label(hit, 'edge');
        } catch { edgeAvailable = false; }
      }
      return undefined;
    },
    async put(key, response) {
      const copy = edgeAvailable ? response.clone() : undefined;
      await memory.put(key, response);
      if (copy) {
        try { await edge!.put(key, copy); }
        catch { edgeAvailable = false; }
      }
    },
  };
}

const memory = createDocumentMemoryCache();
export function publicDocumentCache(): DocumentCache {
  let edge: DocumentCache | undefined;
  try { edge = (globalThis as unknown as { caches?: { default?: DocumentCache } }).caches?.default; }
  catch { /* Some hosts deny even access to their shared cache. */ }
  return layeredDocumentCache(memory, edge);
}

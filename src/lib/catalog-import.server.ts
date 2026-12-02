import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { readProductCsvValues, PRODUCT_CSV_MAX_ROWS, type ProductCsvValues } from "./catalog-csv";
import { parseMoney } from "./format";
import { resolveComparePrice } from "./compare-price";
import { sanitizeHtml } from "./sanitize-html";
import { stableMediaUrl } from "./media-url";
import { requireStoreId } from "./admin-store-scope";

type Product = Record<string, any>;
type ValidateProduct = (value: unknown) => Product;
const json = (row: ProductCsvValues, key: string, fallback: unknown) => row[key]?.trim() ? JSON.parse(row[key]!) ?? fallback : fallback;
const split = (value?: string) => (value ?? "").split("|").map(v => v.trim()).filter(Boolean);
const offerSchema = z.object({ badge: z.string().max(120).optional(), highlight: z.string().max(300).optional(), flash_label: z.string().max(120).optional(), countdown_seconds: z.number().nonnegative().optional() });
const shippingSchema = z.object({ free: z.boolean().optional(), fee: z.number().nonnegative().optional(), min_days: z.number().int().nonnegative().optional(), max_days: z.number().int().nonnegative().optional(), options: z.array(z.object({ id: z.string().max(100), label: z.string().max(200), eta: z.string().max(200), price: z.number().nonnegative(), description: z.string().max(500).optional(), deadline: z.string().max(200).optional() })).max(40).optional() });

/** Uses the same product validator as the editor. IDs, store and visibility never come from CSV. */
export function buildCatalogProduct(values: ProductCsvValues, storeId: string, template: Product, index: number, validate: ValidateProduct): Product {
  requireStoreId(storeId);
  const row = readProductCsvValues(values);
  const media = [
    ...split(values["imagens"]).map(url => ({ type: "image", url, alt: row.name })),
    ...split(values["videos"]).map(url => ({ type: "video", url })),
  ];
  for (const item of media) {
    if (item.url.startsWith("/api/public/media/")) continue;
    let url: URL;
    try { url = new URL(item.url); } catch { throw new Error("Endereço de imagem ou vídeo inválido."); }
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error("Endereço de imagem ou vídeo inválido.");
  }
  const html = sanitizeHtml(values["descricao_html"] ?? "");
  // Prefer the supplied rich description; do not render a second copy of the same text.
  const text = values["descricao"]?.trim() ?? "";
  const description = html.replace(/<[^>]*>|&nbsp;/g, "").trim() ? [] : text.split(/\n\s*\n/).filter(Boolean).map(text => ({ type: "paragraph", text }));
  const result = validate({
    id: randomUUID(), store_id: storeId,
    name: values["nome_interno"]?.trim() || row.name, title: row.name,
    subtitle: values["subtitulo"]?.trim() || null, slug: row.slug,
    price: row.price, previous_price: resolveComparePrice(row.price, values["preco_comparacao"] ? parseMoney(values["preco_comparacao"]) : null),
    stock: row.stock, active: false, warranty: values["garantia"]?.trim() || template["warranty"] || null,
    rating: values["nota"]?.trim() ? Number(values["nota"].replace(",", ".")) : 0,
    reviews_count: Number(values["avaliacoes_qtd"] || 0), sold_count: Number(values["vendidos"] || 0),
    media, description, specs: json(values, "especificacoes", []),
    protection: json(values, "protecao", template["protection"] ?? {}),
    creator_videos: json(values, "videos_criadores", []), reviews: json(values, "avaliacoes", []),
    sections: json(values, "secoes", {}), display: json(values, "exibicao", {}),
    variants: json(values, "variantes", []), variant_combos: json(values, "combinacoes_variantes", []),
    catalog: { status: "draft", tags: split(values["tags"]), description_html: html || null },
  });
  return { ...result, store_id: storeId, active: false, catalog: { ...result["catalog"], status: "draft" },
    offer: offerSchema.parse(json(values, "oferta", template["offer"] ?? {})),
    shipping: shippingSchema.parse(json(values, "frete", template["shipping"] ?? {})),
    terms: values["termos"]?.trim() || template["terms"] || null,
    sort_order: Number(template["sort_order"] ?? 0) + index + 1 };
}

const IMAGE_LIMIT = 5 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const IMAGE_URL = /https:\/\/[a-z0-9]{20}\.supabase\.co\/storage\/v1\/object\/(?:sign|public)\/product-images\/(?:uploads\/)?[a-f0-9-]+\.(?:webp|png|jpe?g|gif)(?:\?[^\s"'<>]*)?/gi;

/** Only the explicitly supplied HTTPS Supabase image URLs are fetched; no arbitrary hosts/redirects. */
export function catalogImageSource(value: string): { key: string; target: string } | null {
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "https:" || !/^[a-z0-9]{20}\.supabase\.co$/.test(url.hostname) || url.port || url.username || url.password) return null;
  const match = url.pathname.match(/^\/storage\/v1\/object\/(?:sign|public)\/product-images\/((?:uploads\/)?[a-f0-9-]+\.(webp|png|jpe?g|gif))$/i);
  if (!match) return null;
  const key = `${url.origin}/product-images/${match[1]}`;
  const hash = createHash("sha256").update(key).digest("hex").slice(0, 32);
  const uuid = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20)}`;
  return { key, target: `${uuid}.${match[2]!.toLowerCase()}` };
}

async function imageBytes(response: Response): Promise<Uint8Array> {
  if (!response.ok || !response.body || !TYPES.has((response.headers.get("content-type") ?? "").split(";")[0]!.toLowerCase()) || Number(response.headers.get("content-length") ?? 0) > IMAGE_LIMIT) throw new Error("Imagem indisponível, inválida ou maior que 5 MB.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = []; let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      total += value.byteLength;
      if (total > IMAGE_LIMIT) throw new Error("Imagem maior que 5 MB.");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const bytes = new Uint8Array(total); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  if (!bytes.length) throw new Error("Imagem vazia.");
  return bytes;
}

export async function migrateCatalogImages(products: Product[], db: any, ownOrigin: string, request: typeof fetch = fetch): Promise<{ products: Product[]; images: number; bytes: number }> {
  const own = new URL(ownOrigin).origin;
  const sources = new Map<string, { url: string; target: string }>();
  const collect = (v: unknown): void => {
    if (typeof v === "string") {
      for (const match of v.matchAll(IMAGE_URL)) {
        const source = catalogImageSource(match[0]);
        if (source && new URL(match[0]).origin !== own && !sources.has(source.key)) sources.set(source.key, { url: match[0], target: source.target });
      }
    } else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === "object") Object.values(v).forEach(collect);
  };
  products.forEach(collect);
  if (sources.size > 200) throw new Error("Importe no máximo 200 imagens por lote.");
  const queue = [...sources.values()]; let cursor = 0, totalBytes = 0;
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
    for (;;) {
      const source = queue[cursor++]; if (!source) return;
      try {
        const response = await request(source.url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
        const bytes = await imageBytes(response);
        totalBytes += bytes.byteLength;
        if (totalBytes > 100 * 1024 * 1024) throw new Error("Lote de imagens maior que 100 MB.");
        const { error } = await db.storage.from("product-images").upload(source.target, bytes, { contentType: response.headers.get("content-type")!.split(";")[0], upsert: false });
        if (error && String(error.statusCode ?? error.status) !== "409" && error.error !== "Duplicate") throw new Error("Falha ao copiar a imagem para a loja atual.");
      } catch { throw new Error(`Não foi possível copiar a imagem ${source.target}. Nenhum produto deste lote foi cadastrado; tente novamente.`); }
    }
  }));
  const replace = (v: any): any => {
    if (typeof v === "string") return v.replace(IMAGE_URL, url => {
      if (new URL(url).origin === own) return stableMediaUrl(url);
      const source = catalogImageSource(url);
      return source && sources.has(source.key) ? `/api/public/media/${source.target}` : url;
    });
    if (Array.isArray(v)) return v.map(replace);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, value]) => [k, replace(value)]));
    return v;
  };
  return { products: products.map(replace), images: sources.size, bytes: totalBytes };
}

/** Insert-only, retry-safe batch: never changes a product which already exists. */
export async function importCatalogRows(db: any, storeId: string, values: ProductCsvValues[], validate: ValidateProduct, ownOrigin: string) {
  requireStoreId(storeId);
  if (!values.length || values.length > PRODUCT_CSV_MAX_ROWS) throw new Error("Lote de produtos inválido.");
  const { data: store, error: storeError } = await db.from("store_settings").select("id").eq("id", storeId).maybeSingle();
  if (storeError || !store) throw new Error("Loja não encontrada.");
  const { data: template, error: templateError } = await db.from("products").select("offer,shipping,protection,terms,warranty,sort_order").eq("store_id", storeId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  if (templateError) throw new Error("Não foi possível ler o modelo da loja.");
  const products = values.map((row, index) => {
    try { return buildCatalogProduct(row, storeId, template ?? {}, index, validate); }
    catch (e) { throw new Error(`Produto ${index + 1}: ${(e as Error).message}`); }
  });
  const slugs = products.map(p => p["slug"] as string);
  if (new Set(slugs).size !== slugs.length) throw new Error("Há endereços repetidos no lote.");
  const { data: existing, error: existingError } = await db.from("products").select("slug").in("slug", slugs);
  if (existingError) throw new Error("Não foi possível verificar produtos já cadastrados.");
  const known = new Set((existing ?? []).map((p: { slug: string }) => p.slug));
  const pending = products.filter(p => !known.has(p["slug"]));
  if (!pending.length) return { ok: true as const, created: 0, skipped: products.length, images: 0, bytes: 0 };
  const migrated = await migrateCatalogImages(pending, db, ownOrigin);
  const { data: inserted, error } = await db.from("products").upsert(migrated.products, { onConflict: "slug", ignoreDuplicates: true }).select("id,slug");
  if (error) throw new Error("Não foi possível cadastrar o lote. Nenhum produto existente foi alterado.");
  const created = inserted?.length ?? 0;
  return { ok: true as const, created, skipped: products.length - created, images: migrated.images, bytes: migrated.bytes };
}

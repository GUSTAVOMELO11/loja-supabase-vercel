import { z } from 'zod';
import { FONT_OPTIONS } from './store-fonts';

export const BUILTIN_PAGES = [
  { id: 'privacy', name: 'Política de Privacidade', slug: 'politica-de-privacidade', kind: 'policy' },
  { id: 'refund', name: 'Política de Reembolso', slug: 'politica-de-reembolso', kind: 'policy' },
  { id: 'shipping', name: 'Política de Entrega', slug: 'politica-de-entrega', kind: 'policy' },
  { id: 'terms', name: 'Termos de Uso', slug: 'termos-de-uso', kind: 'policy' },
  { id: 'tracking', name: 'Rastrear Pedido', slug: 'rastrear-pedido', kind: 'tracking' },
] as const;
const url = z.string().max(2000).refine(v => !v || /^https:\/\//i.test(v) || /^\/(?!\/)/.test(v), 'Use /pagina ou https://.');
const hex = z.string().regex(/^#[0-9a-f]{6}$/i).optional();
export const pageStyleSchema = z.object({
  font: z.string().refine(v => FONT_OPTIONS.some(f => f.id === v)).default('current'),
  size: z.number().min(10).max(72).default(16), weight: z.number().min(100).max(900).default(400),
  align: z.enum(['left','center','right']).default('left'), color: hex, bg: hex, border: hex,
  padding: z.number().min(0).max(100).default(16), margin: z.number().min(0).max(100).default(16),
  radius: z.number().min(0).max(40).default(0), border_width: z.number().min(0).max(8).default(0),
});
export type RichNode = { type: string; text?: string; attrs?: Record<string, string | number | boolean | null>; marks?: Array<{ type: string; attrs?: Record<string, string | number | boolean | null> }>; content?: RichNode[] };
const allowedNodes = new Set(['doc','paragraph','heading','text','bulletList','orderedList','listItem','hardBreak','horizontalRule','blockquote','codeBlock']);
const allowedMarks = new Set(['bold','italic','strike','underline','code','link']);
/** Text links may include the contact links emitted automatically by TipTap. */
export function isRichLinkHref(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2000 || /[\u0000-\u001f\u007f]/.test(value)) return false;
  return /^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value) || /^mailto:[^\s@?]+@[^\s@?]+(?:\?[^\s]*)?$/i.test(value) || /^tel:\+?[\d(). -]+$/i.test(value);
}
export function validateRichNode(value: unknown, depth = 0): value is RichNode {
  if (!value || typeof value !== 'object' || depth > 15) return false;
  const n = value as RichNode;
  if (!allowedNodes.has(n.type) || (n.text !== undefined && typeof n.text !== 'string')) return false;
  if (n.marks && (!Array.isArray(n.marks) || n.marks.some(m => !m || !allowedMarks.has(m.type) || (m.type === 'link' && !url.safeParse(m.attrs?.['href']).success && !isRichLinkHref(m.attrs?.['href']))))) return false;
  return !n.content || (Array.isArray(n.content) && n.content.length <= 1000 && n.content.every(c => validateRichNode(c,depth+1)));
}
export const pageBlockSchema = z.object({ id: z.string().min(1).max(80), type: z.enum(['text','image','button','divider','space']), text: z.string().max(50000).default(''), rich: z.custom<RichNode>(validateRichNode).optional(), url: url.default(''), page: z.string().max(120).optional(), alt: z.string().max(300).default(''), style: pageStyleSchema });
export const storePageSchema = z.object({
  id: z.string().min(1).max(120), name: z.string().trim().min(1).max(120), title: z.string().max(200), managed: z.boolean().optional(),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/,'Use letras minúsculas, números e hífens.'),
  kind: z.enum(['custom','policy','tracking']), seo_title: z.string().max(160).default(''), seo_description: z.string().max(320).default(''),
  blocks: z.array(pageBlockSchema), style: pageStyleSchema,
  tracking: z.object({ title:z.string().max(80).optional(),subtitle:z.string().max(200).optional(),input_label:z.string().max(80).optional(),input_placeholder:z.string().max(80).optional(),button_label:z.string().max(40).optional(),security_note:z.string().max(300).optional() }).optional(),
});
export type StorePage = z.infer<typeof storePageSchema>;
export type PageBlock = z.infer<typeof pageBlockSchema>;
export const RESERVED_PAGE_SLUGS = new Set(['admin','auth','api','produto','loja','pagina','checkout-v1','checkout-v2','checkout-v3','checkout-novo','pagamento','pagamento-2','pix','pedido-confirmado','reset-password',...BUILTIN_PAGES.map(p=>p.slug)]);
export function assertPageSlug(page: StorePage, others: StorePage[]) {
  const builtin = BUILTIN_PAGES.find(p=>p.id===page.id);
  if (builtin && (page.slug !== builtin.slug || page.kind !== builtin.kind)) throw new Error('O endereço e a função desta página existente são preservados.');
  if (!builtin && RESERVED_PAGE_SLUGS.has(page.slug)) throw new Error('Este endereço está reservado para uma página existente.');
  if (others.some(p=>p.id!==page.id&&p.slug===page.slug)) throw new Error('Já existe uma página com este endereço nesta loja.');
}
export function createPage(name = 'Nova página', kind: StorePage['kind'] = 'custom'): StorePage {
  return storePageSchema.parse({id:crypto.randomUUID(),name,title:name,slug:`nova-pagina-${crypto.randomUUID().slice(0,8)}`,kind,blocks:[],style:{}});
}
export function pageBlock(type: PageBlock['type']): PageBlock { return pageBlockSchema.parse({id:crypto.randomUUID(),type,style:{}}); }
export function builtinPages(store: {policies?: Record<string,string>;tracking_page?: StorePage['tracking']}): StorePage[] {
  return BUILTIN_PAGES.map(p => ({...createPage(p.name,p.kind),...p,title:p.id==='tracking'?(store.tracking_page?.title||'Rastrear meu pedido'):p.name,blocks:p.kind==='policy'&&store.policies?.[p.id]?[{...pageBlock('text'),id:`${p.id}-content`,text:store.policies[p.id]??''}]:[],tracking:p.id==='tracking'?store.tracking_page:undefined}));
}
export function pageHref(page: Pick<StorePage,'id'|'slug'>, storeSlug: string): string {
  const builtin = BUILTIN_PAGES.find(p=>p.id===page.id);
  return builtin?`/${builtin.slug}?loja=${encodeURIComponent(storeSlug)}`:`/loja/${encodeURIComponent(storeSlug)}/pagina/${encodeURIComponent(page.slug)}`;
}
export function pageReferences(value: unknown, id: string): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(v=>pageReferences(v,id));
  const obj = value as Record<string,unknown>;
  return obj['page']===id || Object.values(obj).some(v=>pageReferences(v,id));
}

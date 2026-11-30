import { z } from 'zod';
import type { HomeCollection } from './product-types';
import { SOCIAL_BRAND_PATHS } from './social-brand-icons';
import { pageHref, type StorePage } from './store-pages';
import { canonicalStorefrontHref, storeCollectionPath, storeHomePath } from './storefront-urls';

/**
 * Rodapé premium editável (Editor Visual > Rodapé). Fica opcional em `home.footer`:
 * lojas sem essa configuração continuam exibindo o rodapé clássico já publicado.
 * Nenhum texto, marca ou dado empresarial é inventado — tudo vem do lojista.
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
/** Endereço interno (/pagina) ou HTTPS; vazio permitido enquanto o lojista preenche. */
export const safeUrl = z.string().max(1000).refine(v => !v || /^\/(?!\/)/.test(v) || /^https:\/\//i.test(v), 'Use um endereço interno (/pagina) ou HTTPS.');
const httpsUrl = z.string().max(1000).refine(v => !v || /^https:\/\//i.test(v), 'Use um endereço HTTPS.');
const imageUrl = z.string().max(2000).refine(v => !v || /^https:\/\//i.test(v) || /^\/(?!\/)/.test(v), 'Imagem inválida.');

export const SOCIAL_NETWORKS = [...Object.keys(SOCIAL_BRAND_PATHS), 'email', 'website'] as const;
export const SOCIAL_LABELS: Record<string, string> = { ...Object.fromEntries(Object.entries(SOCIAL_BRAND_PATHS).map(([k, v]) => [k, v.label])), email: 'E-mail', website: 'Site' };

export const FOOTER_PAGES = [
  { id: 'home', label: 'Página inicial' },
  { id: 'privacy', label: 'Política de Privacidade' },
  { id: 'refund', label: 'Política de Reembolso' },
  { id: 'shipping', label: 'Política de Entrega' },
  { id: 'terms', label: 'Termos de Uso' },
  { id: 'tracking', label: 'Rastrear Pedido' },
] as const;
const PAGE_PATHS: Record<string, string> = { privacy: '/politica-de-privacidade', refund: '/politica-de-reembolso', shipping: '/politica-de-entrega', terms: '/termos-de-uso', tracking: '/rastrear-pedido' };

export const footerLinkSchema = z.object({
  id: z.string().min(1).max(80), label: z.string().max(120), target: z.enum(['page', 'url']),
  page: z.string().max(120).optional(), url: safeUrl.optional(), new_tab: z.boolean(), enabled: z.boolean(),
});
export const footerTabSchema = z.object({
  id: z.string().min(1).max(80), title: z.string().max(120), enabled: z.boolean(), open: z.boolean(),
  links: z.array(footerLinkSchema).max(60),
});
export const footerSocialSchema = z.object({
  id: z.string().min(1).max(80), network: z.enum(SOCIAL_NETWORKS), url: z.string().max(1000), enabled: z.boolean(),
  icon_color: hex.optional(), border_color: hex.optional(), size: int(24, 72).optional(),
});
export const footerImageSchema = z.object({
  id: z.string().min(1).max(80), url: imageUrl, alt: z.string().max(160), link: safeUrl.optional(),
  enabled: z.boolean(), size: int(50, 200).optional(),
});
export const COMPANY_FIELDS = [
  ['legal_name', 'Razão social'], ['trade_name', 'Nome fantasia'], ['cnpj', 'CNPJ'], ['street', 'Endereço'], ['number', 'Número'],
  ['complement', 'Complemento'], ['district', 'Bairro'], ['city', 'Cidade'], ['state', 'Estado'], ['zip', 'CEP'],
  ['email', 'E-mail'], ['phone', 'Telefone'], ['whatsapp', 'WhatsApp'],
] as const;
export type CompanyField = typeof COMPANY_FIELDS[number][0];
const companyEntry = z.object({ value: z.string().max(300), show: z.boolean() });

export const storeFooterSchema = z.object({
  version: z.literal(1),
  appearance: z.object({
    bg_mode: z.enum(['solid', 'gradient']), bg_color: hex, gradient_colors: z.array(hex).min(2).max(3),
    gradient_direction: z.enum(['180deg', '160deg', '135deg', '90deg', '45deg', '0deg']),
    title_color: hex, text_color: hex, icon_color: hex, divider_color: hex, link_color: hex,
    padding_x: int(0, 80), padding_top: int(0, 160), padding_bottom: int(0, 200), section_gap: int(8, 80),
  }),
  logo: z.object({ enabled: z.boolean(), url: imageUrl.nullable(), width_mobile: int(60, 320), width_desktop: int(80, 420), align: z.enum(['left', 'center', 'right']), invert: z.boolean() }),
  slogan: z.object({ enabled: z.boolean(), text: z.string().max(300), color: hex, font: z.string().max(40), size: int(10, 32), align: z.enum(['left', 'center', 'right']) }),
  socials: z.object({ enabled: z.boolean(), size: int(28, 72), radius: int(0, 36), icon_color: hex, border_color: hex, items: z.array(footerSocialSchema).max(20) }),
  tabs: z.object({ desktop_layout: z.enum(['columns', 'accordion']), title_size: int(12, 28), link_size: int(11, 22), items: z.array(footerTabSchema).max(30) }),
  payments: z.object({ enabled: z.boolean(), title: z.string().max(80), card_style: z.enum(['card', 'plain']), card_bg: hex, height: int(28, 90), items: z.array(footerImageSchema).max(40) }),
  trust: z.object({ enabled: z.boolean(), height: int(28, 140), items: z.array(footerImageSchema).max(40) }),
  company: z.object({ fields: z.record(z.enum(COMPANY_FIELDS.map(f => f[0]) as [CompanyField, ...CompanyField[]]), companyEntry), show_copyright: z.boolean(), size: int(10, 18) }),
  partners: z.object({ enabled: z.boolean(), height: int(20, 100), separator: z.boolean(), items: z.array(footerImageSchema).max(30) }),
  dividers: z.object({ enabled: z.boolean(), thickness: int(1, 4), spacing: int(6, 40) }),
  decoration: z.object({ enabled: z.boolean(), colors: z.array(hex).min(1).max(2), intensity: int(0, 100), height: int(20, 220) }),
  /** Único modelo: 'reference' (preto em colunas). Valores antigos ('classic') são lidos como 'reference'. */
  model: z.enum(['classic', 'reference']).optional(),
  contact: z.object({ enabled: z.boolean(), show_email: z.boolean(), show_phone: z.boolean().optional(), show_whatsapp: z.boolean().optional(), show_address: z.boolean(), icon_color: hex }).optional(),
  tracking: z.object({
    mode: z.enum(['link', 'card']).optional(),
    title: z.string().max(80).optional(), description: z.string().max(200).optional(), button_label: z.string().max(60).optional(),
    background: hex.optional(), border_color: hex.optional(), icon_color: hex.optional(), button_bg: hex.optional(), button_text: hex.optional(),
  }).optional(),
  legal: z.object({ enabled: z.boolean(), show_identity: z.boolean(), show_address: z.boolean(), icon_color: hex, box_color: hex, extra_text: z.string().max(400), copyright_extra: z.string().max(300) }).optional(),
  text: z.object({ font: z.string().max(40), title_size: int(10, 24), title_weight: int(400, 900), link_size: int(11, 20), body_size: int(11, 20), link_gap: int(4, 28) }).optional(),
});
export type StoreFooterConfig = z.infer<typeof storeFooterSchema>;
export type FooterTab = z.infer<typeof footerTabSchema>;
export type FooterLink = z.infer<typeof footerLinkSchema>;
export type FooterSocial = z.infer<typeof footerSocialSchema>;
export type FooterImage = z.infer<typeof footerImageSchema>;

export const newId = () => crypto.randomUUID();
export function createFooterLink(values: Partial<FooterLink> = {}): FooterLink { return { id: newId(), label: '', target: 'url', url: '', new_tab: false, enabled: true, ...values }; }
export function createFooterTab(title = 'Nova aba'): FooterTab { return { id: newId(), title, enabled: true, open: false, links: [] }; }
export function createFooterImage(url = ''): FooterImage { return { id: newId(), url, alt: '', enabled: true }; }
export function createFooterSocial(network: FooterSocial['network'] = 'instagram'): FooterSocial { return { id: newId(), network, url: '', enabled: true }; }

/** Estilo inicial vinho/roxo da referência; conteúdo apenas com dados reais já cadastrados na loja. */
export function createDefaultFooter(store: { footer_logo_url?: string | null; logo_url?: string | null; footer_text?: string | null; tagline?: string | null; support_email?: string | null; whatsapp?: string | null }): StoreFooterConfig {
  const text = (store.footer_text || store.tagline || '').slice(0, 300);
  const fields = Object.fromEntries(COMPANY_FIELDS.map(([key]) => [key, { value: '', show: true }])) as StoreFooterConfig['company']['fields'];
  if (store.support_email) fields.email = { value: store.support_email.slice(0, 300), show: true };
  if (store.whatsapp) fields.whatsapp = { value: store.whatsapp.slice(0, 300), show: true };
  const pageLink = (page: string, label: string) => createFooterLink({ target: 'page', page, label });
  return {
    version: 1,
    appearance: { bg_mode: 'gradient', bg_color: '#4f0b37', gradient_colors: ['#5c0f43', '#460930', '#561040'], gradient_direction: '160deg', title_color: '#ffffff', text_color: '#f1e3ec', icon_color: '#ffffff', divider_color: '#a7708f', link_color: '#f6eaf1', padding_x: 24, padding_top: 44, padding_bottom: 96, section_gap: 32 },
    logo: { enabled: true, url: store.footer_logo_url || store.logo_url || null, width_mobile: 200, width_desktop: 240, align: 'center', invert: !store.footer_logo_url && !!store.logo_url },
    slogan: { enabled: !!text, text, color: '#f1e3ec', font: 'current', size: 15, align: 'center' },
    socials: { enabled: true, size: 44, radius: 10, icon_color: '#ffffff', border_color: '#ffffff', items: [] },
    tabs: { desktop_layout: 'columns', title_size: 17, link_size: 14, items: [
      { ...createFooterTab('Políticas'), links: [pageLink('privacy', 'Política de Privacidade'), pageLink('refund', 'Política de Reembolso'), pageLink('shipping', 'Política de Entrega'), pageLink('terms', 'Termos de Uso')] },
      { ...createFooterTab('Precisa de Ajuda?'), links: [pageLink('tracking', 'Rastrear Pedido')] },
    ] },
    payments: { enabled: true, title: 'Formas de pagamento', card_style: 'card', card_bg: '#ffffff', height: 44, items: [] },
    trust: { enabled: true, height: 56, items: [] },
    company: { fields, show_copyright: true, size: 12 },
    partners: { enabled: true, height: 34, separator: true, items: [] },
    dividers: { enabled: true, thickness: 1, spacing: 14 },
    decoration: { enabled: true, colors: ['#8c2466', '#2f0620'], intensity: 55, height: 80 },
    model: 'reference',
    contact: { enabled: true, show_email: true, show_phone: true, show_whatsapp: true, show_address: true, icon_color: '#f97316' },
    tracking: {},
    legal: { enabled: true, show_identity: true, show_address: true, icon_color: '#f97316', box_color: '#3f3f46', extra_text: '', copyright_extra: '' },
    text: { font: 'current', title_size: 14, title_weight: 800, link_size: 14, body_size: 14, link_gap: 14 },
  };
}

const EMPTY_STORE = {};
/** Completa configurações antigas/parciais com o padrão, sem perder nada que o lojista salvou. */
export function normalizeFooter(raw: Partial<StoreFooterConfig> | undefined | null): StoreFooterConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const base = createDefaultFooter(EMPTY_STORE);
  const merged = { ...base } as Record<string, unknown>;
  for (const key of Object.keys(base) as (keyof StoreFooterConfig)[]) {
    const value = raw[key];
    if (key === 'version') continue;
    if (key === 'model') { merged[key] = 'reference'; continue; }
    if (value && typeof value === 'object') merged[key] = { ...(base[key] as object), ...(value as object) };
  }
  const company = merged['company'] as StoreFooterConfig['company'];
  company.fields = { ...base.company.fields, ...(raw.company?.fields ?? {}) };
  if (!raw.tabs) (merged['tabs'] as StoreFooterConfig['tabs']).items = [];
  return merged as StoreFooterConfig;
}

function storeQuery(slug?: string | null) { return slug && slug !== 'principal' ? `?loja=${encodeURIComponent(slug)}` : ''; }
/** Resolve o destino real de um link; retorna null quando a página vinculada não existe mais. */
export function footerLinkHref(link: FooterLink, store: { slug?: string | null; pages?: StorePage[] }, collections: HomeCollection[] = []): string | null {
  if (link.target === 'url') return link.url && safeUrl.safeParse(link.url).success ? canonicalStorefrontHref(link.url) : null;
  const page = link.page ?? '';
  if (page === 'home') return storeHomePath(store.slug);
  if (PAGE_PATHS[page]) return `${PAGE_PATHS[page]}${storeQuery(store.slug)}`;
  const custom=store.pages?.find(p=>p.id===page);
  if(custom&&store.slug)return pageHref(custom,store.slug);
  if (page.startsWith('collection:')) {
    const collection = collections.find(c => c.id === page.slice(11));
    if (!collection || !store.slug) return null;
    return storeCollectionPath(store.slug, collection);
  }
  return null;
}

/** Defaults for the approved Praxis card. An explicit mode always wins, so
 * switching back to the original links survives normalization/publication.
 * Other stores retain their previous footer unless they choose the card. */
export function resolveFooterTracking(footer: StoreFooterConfig, storeId?: string, accent = '#e32636') {
  const hadTracking = footer.tabs.items.some(tab => tab.enabled && tab.title.trim() && tab.links.some(link => link.enabled && link.label.trim() && link.target === 'page' && link.page === 'tracking'));
  const config = footer.tracking;
  return {
    title: config?.title ?? 'Acompanhe seu pedido', description: config?.description ?? 'Veja as atualizações da sua entrega.', button_label: config?.button_label ?? 'Rastrear meu pedido',
    background: config?.background ?? '#161618', border_color: config?.border_color ?? '#2b2b31', icon_color: config?.icon_color ?? accent, button_bg: config?.button_bg ?? accent, button_text: config?.button_text ?? '#ffffff',
    mode: config?.mode ?? (storeId === 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' && hadTracking ? 'card' : 'link'),
  };
}

export function footerTrackingHref(store: { slug?: string | null }): string {
  return `${PAGE_PATHS['tracking']}${storeQuery(store.slug)}`;
}
export function socialHref(item: FooterSocial): string | null {
  const url = item.url.trim();
  if (!url) return null;
  if (item.network === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) ? `mailto:${url}` : null;
  return httpsUrl.safeParse(url).success ? url : null;
}
export function visibleSocials(items: FooterSocial[]) { return items.filter(i => i.enabled && socialHref(i)); }
export function visibleImages(items: FooterImage[]) { return items.filter(i => i.enabled && i.url); }
export function visibleTabs(items: FooterTab[]) { return items.filter(t => t.enabled && t.title.trim()); }

/** Linhas de dados da empresa, apenas com campos preenchidos e marcados para exibição. */
export function companyLines(fields: StoreFooterConfig['company']['fields']): string[] {
  const v = (key: CompanyField) => { const f = fields[key]; return f?.show && f.value.trim() ? f.value.trim() : ''; };
  const identity = [v('legal_name'), v('trade_name'), v('cnpj') && `CNPJ: ${v('cnpj')}`].filter(Boolean).join(' | ');
  const street = [v('street'), v('number')].filter(Boolean).join(', ');
  const cityState = [v('city'), v('state') && `(${v('state')})`].filter(Boolean).join(' ');
  const address = [street, v('complement'), v('district'), v('zip') && `CEP ${v('zip')}`, cityState].filter(Boolean).join(' – ');
  const contact = [v('email'), v('phone') && `Tel.: ${v('phone')}`, v('whatsapp') && `WhatsApp: ${v('whatsapp')}`].filter(Boolean).join(' | ');
  return [identity, address, contact].filter(Boolean);
}
/** Campos exigidos pelo Decreto 7.962/2013 (comércio eletrônico) que estão vazios ou ocultos. */
export function missingLegalFields(fields: StoreFooterConfig['company']['fields']): string[] {
  const required: [CompanyField, string][] = [['legal_name', 'Razão social'], ['cnpj', 'CNPJ'], ['street', 'Endereço'], ['city', 'Cidade']];
  const missing = required.filter(([key]) => !(fields[key]?.show && fields[key]?.value.trim())).map(([, label]) => label);
  if (!['email', 'phone', 'whatsapp'].some(k => fields[k as CompanyField]?.show && fields[k as CompanyField]?.value.trim())) missing.push('Contato (e-mail, telefone ou WhatsApp)');
  return missing;
}
export function footerBackground(a: StoreFooterConfig['appearance']): string {
  return a.bg_mode === 'gradient' ? `linear-gradient(${a.gradient_direction}, ${a.gradient_colors.join(', ')})` : a.bg_color;
}
export function moveItem<T>(items: T[], index: number, offset: number): T[] {
  const target = index + offset;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items]; const [item] = next.splice(index, 1); next.splice(target, 0, item as T); return next;
}

/** Endereço comercial em uma linha, somente com campos preenchidos e visíveis. */
export function companyAddress(fields: StoreFooterConfig['company']['fields']): string {
  const v = (key: CompanyField) => { const f = fields[key]; return f?.show && f.value.trim() ? f.value.trim() : ''; };
  const street = [v('street'), v('number')].filter(Boolean).join(', ');
  const cityState = [v('city'), v('state')].filter(Boolean).join(' – ');
  return [street, v('complement'), v('district'), cityState, v('zip') && `CEP ${v('zip')}`].filter(Boolean).join(', ');
}
export function companyValue(fields: StoreFooterConfig['company']['fields'], key: CompanyField): string {
  const f = fields[key]; return f?.show && f.value.trim() ? f.value.trim() : '';
}

/** Keep the entered number visible; only create actionable links for numbers
 * with a usable destination. Never invent a DDD or the ninth digit. */
export function footerPhoneHref(value: string, kind: 'phone' | 'whatsapp'): string | null {
  const raw = value.trim(), digits = raw.replace(/\D/g, '');
  if (!/^[+\d\s().-]+$/.test(raw) || digits.length < 8 || digits.length > 15) return null;
  if (kind === 'phone') return `tel:${raw.startsWith('+') ? '+' : ''}${digits}`;
  if (raw.startsWith('+')) return `https://wa.me/${digits}`;
  if (digits.length === 10 || digits.length === 11) return `https://wa.me/55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) return `https://wa.me/${digits}`;
  return null;
}

/**
 * Aplica o modelo "referência" (fundo preto, colunas Institucional / Categorias / Termos e Políticas).
 * Usa apenas páginas e coleções reais da loja; dados empresariais e logo já salvos são mantidos.
 */
export function applyReferenceFooter(footer: StoreFooterConfig, store: { pages?: StorePage[]; collections?: HomeCollection[] }): StoreFooterConfig {
  const pages = store.pages ?? [];
  const link = (page: string, label: string) => createFooterLink({ target: 'page', page, label });
  const custom = pages.filter(p => p.kind === 'custom');
  const policyOrder = ['terms', 'privacy', 'shipping', 'refund'];
  const policies = [
    ...policyOrder.map(id => pages.find(p => p.id === id) ?? FOOTER_PAGES.find(p => p.id === id)).filter(Boolean).map(p => link(p!.id, 'name' in p! ? p!.name : p!.label)),
    ...pages.filter(p => p.kind === 'policy' && !policyOrder.includes(p.id)).map(p => link(p.id, p.name)),
  ];
  const categories = (store.collections ?? []).filter(c => c.enabled).map(c => link(`collection:${c.id}`, c.title));
  const institutional = [...custom.map(p => link(p.id, p.name)), link('home', 'Loja'), link('tracking', 'Rastrear Pedido')];
  const tab = (title: string, links: FooterLink[]) => ({ ...createFooterTab(title), links });
  return {
    ...footer, model: 'reference',
    appearance: { ...footer.appearance, bg_mode: 'solid', bg_color: '#000000', title_color: '#ffffff', text_color: '#d4d4d8', link_color: '#e4e4e7', icon_color: '#f97316', divider_color: '#27272a', padding_x: 20, padding_top: 48, padding_bottom: 40, section_gap: 36 },
    logo: { ...footer.logo, align: 'left' },
    slogan: { ...footer.slogan, align: 'left', color: '#d4d4d8', size: 14 },
    tabs: { ...footer.tabs, desktop_layout: 'columns', items: [tab('Institucional', institutional), ...(categories.length ? [tab('Categorias', categories)] : []), tab('Termos e Políticas', policies)] },
    decoration: { ...footer.decoration, enabled: false },
    dividers: { ...footer.dividers, enabled: true, thickness: 1 },
  };
}

import { z } from 'zod';
import poppinsStylesheetHref from '../assets/fonts/poppins/poppins.css?url';

/**
 * Biblioteca de fontes da loja (Central de Fontes).
 * Para incluir uma nova família no futuro, basta adicionar uma entrada em FONT_FAMILIES
 * (e, se quiser, uma variação de peso em FONT_OPTIONS). Nada mais precisa mudar.
 */
export type FontFamily = {
  id: string; name: string; stack: string;
  /** Família no Google Fonts; `null` = fonte do sistema do visitante (nenhum arquivo é baixado). */
  google: string | null;
  italic: boolean; weights: number[]; description: string; sample: 'serif' | 'sans';
  /** Observação exibida na Central (ex.: origem da fonte). */
  source?: string;
};
export const FONT_FAMILIES: FontFamily[] = [
  { id: 'playfair-display', name: 'Playfair Display', stack: '"Playfair Display", Georgia, "Times New Roman", serif', google: 'Playfair+Display:ital,wght@0,400..900;1,400..900', italic: true, weights: [400, 500, 600, 700, 800, 900], description: 'Elegante, clássica e sofisticada. Ideal para títulos de destaque.', sample: 'serif' },
  { id: 'montserrat', name: 'Montserrat', stack: '"Montserrat", ui-sans-serif, system-ui, sans-serif', google: 'Montserrat:ital,wght@0,400..800;1,400..800', italic: true, weights: [400, 500, 600, 700, 800], description: 'Moderna, versátil e profissional. Ótima para e-commerces.', sample: 'sans' },
  { id: 'inter', name: 'Inter', stack: '"Inter", ui-sans-serif, system-ui, sans-serif', google: 'Inter:ital,wght@0,400..800;1,400..800', italic: true, weights: [400, 500, 600, 700, 800], description: 'Limpa, moderna e altamente legível. Perfeita para descrições, interfaces e informações comerciais.', sample: 'sans', source: 'Fonte web (Google Fonts)' },
  { id: 'plus-jakarta-sans', name: 'Plus Jakarta Sans', stack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif', google: 'Plus+Jakarta+Sans:ital,wght@0,400..800;1,400..800', italic: true, weights: [400, 500, 600, 700, 800], description: 'Contemporânea e legível, com pesos de Regular a ExtraBold.', sample: 'sans', source: 'Fonte web (Google Fonts)' },
  // Poppins não é variável: cada peso é um arquivo oficial próprio (o navegador baixa só os pesos realmente usados).
  { id: 'poppins', name: 'Poppins', stack: '"Poppins", ui-sans-serif, system-ui, sans-serif', google: 'Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,300;1,400;1,500;1,600;1,700;1,800;1,900', italic: true, weights: [300, 400, 500, 600, 700, 800, 900], description: 'Geométrica, moderna e elegante. Pesos de Light (300) a Black (900).', sample: 'sans', source: 'Fonte web (Google Fonts)' },
  // Helvetica Neue não tem licença web gratuita: usa a fonte instalada no aparelho (Apple) e cai para Helvetica/Arial nos demais.
  { id: 'helvetica-neue', name: 'Helvetica Neue', stack: '"Helvetica Neue", Helvetica, Arial, ui-sans-serif, sans-serif', google: null, italic: true, weights: [400, 500, 700], description: 'Moderna, elegante e minimalista. Indicada para títulos de produtos e seções.', sample: 'sans', source: 'Fonte do sistema · em aparelhos sem ela, usa Helvetica ou Arial' },
  { id: 'arial', name: 'Arial', stack: 'Arial, "Helvetica Neue", Helvetica, ui-sans-serif, sans-serif', google: null, italic: true, weights: [400, 700], description: 'Clássica, limpa e de excelente legibilidade. Indicada para descrições e textos gerais.', sample: 'sans', source: 'Fonte do sistema · sem download' },
];

/** Opções exibidas nos seletores. "current" mantém a fonte já usada pela loja. */
export type FontOption = { id: string; label: string; family?: string; weight?: number };
export const CURRENT_FONT = 'current';
export const FONT_OPTIONS: FontOption[] = [
  { id: CURRENT_FONT, label: 'Fonte atual da loja' },
  { id: 'playfair-display', label: 'Playfair Display', family: 'playfair-display' },
  { id: 'montserrat', label: 'Montserrat', family: 'montserrat' },
  { id: 'montserrat-semibold', label: 'Montserrat SemiBold', family: 'montserrat', weight: 600 },
  { id: 'inter', label: 'Inter', family: 'inter' },
  { id: 'plus-jakarta-sans', label: 'Plus Jakarta Sans', family: 'plus-jakarta-sans' },
  { id: 'poppins', label: 'Poppins', family: 'poppins' },
  { id: 'helvetica-neue', label: 'Helvetica Neue (sistema)', family: 'helvetica-neue' },
  { id: 'arial', label: 'Arial (sistema)', family: 'arial' },
];

export const TYPOGRAPHY_ROLES = ['heading', 'product_title', 'subheading', 'body', 'price', 'button'] as const;
export type TypographyRole = typeof TYPOGRAPHY_ROLES[number];
export const ROLE_INFO: Record<TypographyRole, { label: string; hint: string; short: string }> = {
  heading: { label: 'Título (H1, H2, H3)', hint: 'Usada em títulos principais, seções e destaques.', short: 'Títulos' },
  product_title: { label: 'Título do produto', hint: 'Nome dos produtos na página e nos cards. Sem escolha própria, segue a fonte e o peso dos títulos.', short: 'Produto' },
  subheading: { label: 'Subtítulo (H4, H5, H6)', hint: 'Usada em subtítulos e chamadas de apoio.', short: 'Subtítulos' },
  body: { label: 'Texto do site (parágrafos)', hint: 'Usada em descrições, informações e textos gerais.', short: 'Textos' },
  price: { label: 'Preços dos produtos', hint: 'Usada nos valores dos produtos. Só muda a aparência, nunca o valor.', short: 'Preços' },
  button: { label: 'Botões', hint: 'Usada em botões, links e ações.', short: 'Botões' },
};

export function findFontOption(id: string | undefined): FontOption { return FONT_OPTIONS.find(o => o.id === id) ?? { id: CURRENT_FONT, label: 'Fonte atual da loja' }; }
export function findFontFamily(id: string | undefined): FontFamily | undefined { return FONT_FAMILIES.find(f => f.id === id); }

export const typographyRoleSchema = z.object({
  font: z.string().max(40).refine(id => FONT_OPTIONS.some(o => o.id === id), 'Fonte indisponível.'),
  size: z.number().int().min(10).max(96).optional(),
  weight: z.number().int().min(100).max(900).multipleOf(100).optional(),
  line_height: z.number().min(0.8).max(2.5).optional(),
  letter_spacing: z.number().min(-0.1).max(0.3).optional(),
  italic: z.boolean().optional(),
});
export type TypographyRoleSettings = z.infer<typeof typographyRoleSchema>;
const rolesShape = { heading: typographyRoleSchema.optional(), product_title: typographyRoleSchema.optional(), subheading: typographyRoleSchema.optional(), body: typographyRoleSchema.optional(), price: typographyRoleSchema.optional(), button: typographyRoleSchema.optional() };
export const typographyRolesSchema = z.object(rolesShape);
export type TypographyRoles = z.infer<typeof typographyRolesSchema>;
export const savedCombinationSchema = z.object({ id: z.string().max(40), name: z.string().trim().min(1).max(40), roles: typographyRolesSchema });
export type SavedCombination = z.infer<typeof savedCombinationSchema>;
/** Tipografia publicada da loja; papéis ausentes mantêm as fontes atuais. */
export const storeTypographySchema = z.object({ source: z.enum(['checkout', 'custom']).optional(), scale_version: z.literal(1).optional(), ...rolesShape, saved: z.array(savedCombinationSchema).max(30).optional() });
export type StoreTypography = z.infer<typeof storeTypographySchema>;

/** Combinação sugerida inicialmente na Central — exibida, nunca aplicada sozinha. */
export const SUGGESTED_TYPOGRAPHY: Required<TypographyRoles> = {
  heading: { font: 'playfair-display' },
  product_title: { font: CURRENT_FONT },
  subheading: { font: 'montserrat' },
  body: { font: 'inter' },
  price: { font: CURRENT_FONT },
  button: { font: 'montserrat-semibold' },
};

export function pickRoles(t: StoreTypography | TypographyRoles | undefined): TypographyRoles {
  const out: TypographyRoles = {};
  for (const role of TYPOGRAPHY_ROLES) { const value = t?.[role]; if (value) out[role] = { ...value }; }
  return out;
}
export function hasAppliedTypography(t: StoreTypography | undefined): boolean {
  return TYPOGRAPHY_ROLES.some(role => { const r = t?.[role]; return !!r && (r.font !== CURRENT_FONT || r.size !== undefined || r.weight !== undefined || r.line_height !== undefined || r.letter_spacing !== undefined || r.italic !== undefined); });
}

/** Declarações CSS de um papel; somente o que foi escolhido explicitamente é emitido. */
export function roleDeclarations(r: TypographyRoleSettings | undefined): string[] {
  if (!r) return [];
  const option = findFontOption(r.font), family = findFontFamily(option.family), out: string[] = [];
  if (family) out.push(`font-family:${family.stack}`);
  const weight = r.weight ?? option.weight;
  if (weight !== undefined) out.push(`font-weight:${weight}`);
  if (r.size !== undefined) out.push(`font-size:${r.size}px`);
  if (r.line_height !== undefined) out.push(`line-height:${r.line_height}`);
  if (r.letter_spacing !== undefined) out.push(`letter-spacing:${r.letter_spacing}em`);
  if (r.italic !== undefined) out.push(`font-style:${r.italic && (!family || family.italic) ? 'italic' : 'normal'}`);
  return out;
}

const SCOPE = '[data-store-typography]';
/** Family-only hooks preserve each component's own size, weight and spacing. */
export function typographyFamilyCss(t: TypographyRoles | undefined): string {
  const rules: string[] = [];
  for (const role of TYPOGRAPHY_ROLES) {
    const family = role === 'product_title' ? effectiveProductTitle(t).family : findFontFamily(findFontOption(t?.[role]?.font).family);
    if (!family) continue;
    rules.push(`${SCOPE}{--store-font-${role}:${family.stack}}`);
    if (role === 'heading') rules.push(`${SCOPE} .font-sn-display{font-family:${family.stack}}`);
    if (role === 'body') rules.push(`${SCOPE}.font-sn-body,${SCOPE} .font-sn-body{font-family:${family.stack}}`);
    rules.push(`${SCOPE} [data-font-role="${role}"]{font-family:${family.stack}}`);
  }
  return rules.join('\n');
}
/** Local custom-section choices resolve live variables, never a captured global family. */
export function customFontFamilies(font: 'display' | 'body' | 'poppins' | 'outfit') {
  const body = 'var(--store-font-body, var(--font-sn-body))';
  if (font === 'outfit') {
    const stack = '"Outfit", ui-sans-serif, system-ui, sans-serif';
    return { body: stack, heading: stack, subheading: stack, button: stack };
  }
  if (font === 'poppins') {
    const stack = findFontFamily('poppins')?.stack ?? body;
    return { body: stack, heading: stack, subheading: stack, button: stack };
  }
  return { body, heading: font === 'body' ? body : 'var(--store-font-heading, var(--font-sn-display))', subheading: 'var(--store-font-subheading, var(--store-font-body, var(--font-sn-body)))', button: 'var(--store-font-button, var(--store-font-body, var(--font-sn-body)))' };
}
const ROLE_SELECTORS: Record<TypographyRole, string> = {
  body: `${SCOPE}`,
  heading: `${SCOPE} :is(h1,h2,h3)`,
  product_title: `${SCOPE} [data-product-title]`,
  subheading: `${SCOPE} :is(h4,h5,h6)`,
  price: `${SCOPE} [data-price]`,
  button: `${SCOPE} :is(button,[role="button"],[data-store-button],input[type="submit"],input[type="button"])`,
};
/** CSS da tipografia publicada, restrito às páginas da vitrine. Vazio = loja inalterada. */
export function typographyCss(t: StoreTypography | undefined): string {
  if (!hasAppliedTypography(t)) return '';
  const rules: string[] = [typographyFamilyCss(t)];
  for (const role of TYPOGRAPHY_ROLES) {
    if (role === 'product_title') continue;
    const decls = roleDeclarations(t?.[role]);
    if (!decls.length) continue;
    if (role === 'body') {
      const family = decls.find(d => d.startsWith('font-family:'));
      if (family) rules.push(`${SCOPE}{${family};--font-sn-body:${family.slice(12)}}`);
      const rest = decls.filter(d => !d.startsWith('font-family:'));
      if (rest.length) rules.push(`${SCOPE} :is(p,li,dd,blockquote){${rest.join(';')}}`);
    } else {
      rules.push(`${ROLE_SELECTORS[role]}{${decls.join(';')}}`);
      // Partes internas do preço (R$, centavos) herdam a família escolhida, mantendo seus tamanhos.
      const family = decls.find(d => d.startsWith('font-family:'));
      if (role === 'price' && family) rules.push(`${ROLE_SELECTORS.price} *{${family}}`);
    }
  }
  const title = productTitleDeclarations(t);
  // !important: estilos fixos dos cards e do bloco de compra não podem sobrescrever a escolha do administrador.
  if (title.length) rules.push(`${ROLE_SELECTORS.product_title}{${title.map(d => `${d} !important`).join(';')}}`);
  return rules.join('\n');
}

/**
 * Fonte efetiva do nome dos produtos: "Título do produto" quando configurado;
 * senão herda família, peso e estilo de "Título (H1, H2, H3)". Tamanhos continuam os de cada local.
 */
export function effectiveProductTitle(t: TypographyRoles | undefined): { family: FontFamily | undefined; weight: number | undefined; italic: boolean | undefined } {
  const own = t?.product_title, ownOption = findFontOption(own?.font), ownFamily = findFontFamily(ownOption.family);
  const head = t?.heading, headOption = findFontOption(head?.font), headFamily = findFontFamily(headOption.family);
  const family = ownFamily ?? headFamily;
  const weight = own?.weight ?? (ownFamily ? ownOption.weight : head?.weight ?? headOption.weight);
  const italic = own?.italic ?? (ownFamily ? undefined : head?.italic);
  return { family, weight, italic: italic === undefined ? undefined : italic && (!family || family.italic) };
}
export function productTitleDeclarations(t: TypographyRoles | undefined): string[] {
  const { family, weight, italic } = effectiveProductTitle(t), out: string[] = [];
  if (family) out.push(`font-family:${family.stack}`);
  if (weight !== undefined) out.push(`font-weight:${weight}`);
  if (italic !== undefined) out.push(`font-style:${italic ? 'italic' : 'normal'}`);
  return out;
}

/** One stylesheet for the selected families. Poppins alone uses the identical
 * bundled WOFF2 files, avoiding a third-party CSS/font connection on the home. */
export function typographyFontsHref(roles: TypographyRoles | undefined, extraFamilies: string[] = []): string | null {
  const ids = new Set(extraFamilies);
  for (const role of TYPOGRAPHY_ROLES) { const family = findFontOption(roles?.[role]?.font).family; if (family) ids.add(family); }
  const families = FONT_FAMILIES.filter(f => ids.has(f.id) && f.google);
  if (!families.length) return null;
  if (families.length === 1 && families[0]?.id === 'poppins') return poppinsStylesheetHref;
  return `https://fonts.googleapis.com/css2?${families.map(f => `family=${f.google}`).join('&')}&display=swap`;
}

/** These pages already request exactly the fonts selected by their store. */
export function hasStoreTypography(routeIds: readonly string[]): boolean {
  return routeIds.some(id => ['/', '/colecao/$collectionSlug', '/loja/$slug', '/loja/$slug/colecao/$collectionSlug', '/produto/$slug', '/pagina-de-produto'].includes(id));
}

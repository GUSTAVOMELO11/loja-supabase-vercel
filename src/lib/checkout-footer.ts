import { z } from 'zod';
import type { StoreSettings } from './product-types';
import type { PaymentMethodsConfig } from './payment-methods';

const text = (max = 160) => z.string().max(max);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const checkoutFooterSchema = z.object({
  visible: z.boolean(), text: text(500), show_contacts: z.boolean(),
  bg: color, text_color: color, accent: color, radius: z.number().int().min(0).max(24), gap: z.number().int().min(8).max(40),
  security_visible: z.boolean(), security_title: text(), security_subtitle: text(240),
  secure_label: text(80), protected_label: text(80), support_label: text(80),
  payments_visible: z.boolean(), payments_text: text(240),
  logo_visible: z.boolean(), logo_url: text(2000).refine(v => !v || /^https:\/\//i.test(v) || /^\/(?!\/)/.test(v)), logo_width: z.number().int().min(60).max(320),
  contact_visible: z.boolean(), email: text(), whatsapp: text(40), address: text(500),
  company_visible: z.boolean(), company_name: text(), legal_name: text(), cnpj: text(40),
  policies: z.array(z.object({ id: text(80), name: text(120), text: z.string(), visible: z.boolean() })),
  policies_visible: z.boolean(), links: z.array(z.object({ id: text(80), label: text(120), page: text(120), visible: z.boolean() })).max(20),
  copyright_visible: z.boolean(), copyright_text: text(300),
}).partial();
type FooterFields = z.infer<typeof checkoutFooterSchema>;
export type CheckoutFooter = { [K in keyof FooterFields]-?: Exclude<FooterFields[K], undefined> };
export const CHECKOUT_FOOTER_DEFAULTS: CheckoutFooter = {
  visible: true, text: '', show_contacts: true, bg: '#f3f3f5', text_color: '#17171b', accent: '#440125', radius: 8, gap: 12,
  security_visible: true, security_title: 'Compra segura', security_subtitle: 'Checkout seguro e criptografado',
  secure_label: 'Compra segura', protected_label: 'Dados protegidos', support_label: 'Suporte ao cliente',
  payments_visible: true, payments_text: 'Disponibilidade conforme as opções do checkout.',
  logo_visible: true, logo_url: '', logo_width: 180,
  contact_visible: true, email: '', whatsapp: '', address: '',
  company_visible: true, company_name: '', legal_name: '', cnpj: '',
  policies_visible: true, policies: [], links: [], copyright_visible: true, copyright_text: 'Todos os direitos reservados.',
};
/** Checkout-only policies never import store pages or legal content. */
export function checkoutFooterPolicies(footer: CheckoutFooter) {
  return footer.policies_visible ? footer.policies.filter(p => p.visible && p.name.trim() && p.text.trim()) : [];
}
/** Only this store receives the merchant-approved missing information. */
export function resolveCheckoutFooter(raw: z.infer<typeof checkoutFooterSchema> | undefined, store: StoreSettings): CheckoutFooter {
  const praxis = store.id === 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' || /^(praxis|nova-loja)$/i.test(store.name.trim());
  const fields = store.home?.footer?.company.fields;
  const value = (key: string) => fields?.[key as keyof typeof fields]?.value?.trim() ?? '';
  const address = [value('street'), value('number'), value('complement'), value('district'), value('city'), value('state'), value('zip') && `CEP ${value('zip')}`].filter(Boolean).join(', ');
  const saved = Object.fromEntries(Object.entries(raw ?? {}).filter(([, v]) => v !== undefined)) as Partial<CheckoutFooter>;
  return { ...CHECKOUT_FOOTER_DEFAULTS,
    logo_url: store.footer_logo_url || store.logo_url || '',
    email: value('email') || store.support_email || (praxis ? 'suporte@praxis.com' : ''),
    whatsapp: value('whatsapp') || store.whatsapp || '',
    address: address || (praxis ? 'Rodovia MG-173, Km 15, Monjolinho, Ribeirão Rezende, Cachoeira de Minas – MG, CEP 37545-000.' : ''),
    company_name: value('trade_name') || (praxis ? 'PRAXIS' : store.name), legal_name: value('legal_name'),
    cnpj: value('cnpj') || (praxis ? '91.360.733/0001-92' : ''),
    ...saved,
    ...(raw?.contact_visible === undefined && raw?.show_contacts === false ? { contact_visible: false } : {}),
  };
}
export function checkoutFooterPayments(cfg: PaymentMethodsConfig): string[] {
  return [...(cfg.pix.enabled ? ['Pix'] : []), ...(cfg.card.enabled ? cfg.card.brands.length ? cfg.card.brands.filter(b => b.enabled).map(b => b.name || 'Cartão de crédito') : ['Visa', 'Mastercard', 'Elo', 'American Express'] : [])];
}
export function checkoutCopyright(footer: CheckoutFooter, year: number): string {
  return `© ${year}${footer.company_name.trim() ? ` ${footer.company_name.trim()}.` : ''}${footer.copyright_text.trim() ? ` ${footer.copyright_text.trim()}` : ''}`;
}
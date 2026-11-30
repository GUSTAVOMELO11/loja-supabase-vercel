import { z } from 'zod';

/**
 * Seção "Localizar Assistência Técnica" da Página inicial.
 * O modelo anterior exibe a mensagem configurada. O fluxo opcional por CEP
 * abre a rede do fornecedor e o formulário privado, sem inventar resultados.
 */
const color = z.string().regex(/^#[0-9a-f]{6}$/i).optional();
export function supplierMapHref(value: string): string | null {
  try { const u = new URL(value.trim()); return u.protocol === 'https:' && !u.username && !u.password && !value.trim().slice(8).includes('https://') ? u.href : null; } catch { return null; }
}
export const assistanceFlowSchema = z.object({
  enabled: z.boolean(), network_url: z.string().max(2000).refine(v => !v.trim() || !!supplierMapHref(v), 'Use um único endereço HTTPS válido.').optional(),
  options_title: z.string().max(100).optional(), options_description: z.string().max(300).optional(),
  network_title: z.string().max(80).optional(), network_description: z.string().max(300).optional(), network_button: z.string().max(60).optional(),
  ticket_title: z.string().max(80).optional(), ticket_description: z.string().max(300).optional(), ticket_button: z.string().max(60).optional(),
  tickets_enabled: z.boolean().optional(), line_options: z.array(z.string().trim().min(1).max(60)).min(1).max(30).optional(),
});
export const DEFAULT_ASSISTANCE_FLOW = {
  enabled: false, network_url: '', options_title: 'Como podemos ajudar?', options_description: 'Escolha uma das opções de atendimento abaixo.',
  network_title: 'Rede autorizada', network_description: 'Consulte os postos de assistência no mapa do fornecedor.', network_button: 'Consultar rede',
  ticket_title: 'Abrir um chamado', ticket_description: 'Conte o que aconteceu e envie os documentos do produto.', ticket_button: 'Abrir chamado',
  tickets_enabled: true, line_options: ['Lava-louças', 'Máquinas de lavar', 'Outros'],
};
export function resolveAssistanceFlow(value?: z.infer<typeof assistanceFlowSchema>) {
  const d = DEFAULT_ASSISTANCE_FLOW;
  return { enabled:value?.enabled??d.enabled, network_url:value?.network_url??d.network_url,
    options_title:value?.options_title??d.options_title, options_description:value?.options_description??d.options_description,
    network_title:value?.network_title??d.network_title, network_description:value?.network_description??d.network_description, network_button:value?.network_button?.trim()||d.network_button,
    ticket_title:value?.ticket_title??d.ticket_title, ticket_description:value?.ticket_description??d.ticket_description, ticket_button:value?.ticket_button?.trim()||d.ticket_button,
    tickets_enabled:value?.tickets_enabled??d.tickets_enabled, line_options:value?.line_options??d.line_options };
}
export const serviceLocatorSchema = z.object({
  assistance: assistanceFlowSchema.optional(),
  show_search: z.boolean(), show_button: z.boolean(), show_card: z.boolean(), show_contact: z.boolean(),
  search_placeholder: z.string().max(80), input_bg: color, input_text: color, input_border: color,
  input_radius: z.number().int().min(0).max(32), show_input_icon: z.boolean(),
  button_label: z.string().max(40), button_bg: color, button_text: color,
  button_radius: z.number().int().min(0).max(32), button_height: z.number().int().min(36).max(64),
  button_width: z.enum(['auto', 'full']),
  unavailable_message: z.string().max(300),
  card_title: z.string().max(120), card_description: z.string().max(300), card_icon: z.string().max(40),
  card_bg: color, card_icon_color: color, card_text_color: color,
  card_height: z.number().int().min(120).max(480), card_radius: z.number().int().min(0).max(48),
  card_padding: z.number().int().min(8).max(64),
  contact_label: z.string().max(60), contact_type: z.enum(['whatsapp', 'phone', 'link']), contact_value: z.string().max(1000),
  contact_bg: color, contact_text: color,
  max_width: z.number().int().min(320).max(1200), gap: z.number().int().min(8).max(64),
});
export type ServiceLocator = z.infer<typeof serviceLocatorSchema>;

export const DEFAULT_SERVICE_LOCATOR: ServiceLocator = {
  show_search: true, show_button: true, show_card: true, show_contact: false,
  search_placeholder: 'Digite sua cidade ou CEP', input_bg: '#ffffff', input_text: '#3b2c68', input_border: '#e4dcef',
  input_radius: 12, show_input_icon: true,
  button_label: 'Buscar', button_bg: '#6a4ba3', button_text: '#ffffff', button_radius: 12, button_height: 46, button_width: 'auto',
  unavailable_message: 'A consulta de assistências ainda não está disponível. Fale com o nosso suporte para encontrar atendimento.',
  card_title: 'Encontre atendimento próximo de você', card_description: 'Consulte os canais de atendimento disponíveis.',
  card_icon: 'map-pin', card_bg: '#4a3478', card_icon_color: '#ffffff', card_text_color: '#ffffff',
  card_height: 240, card_radius: 18, card_padding: 28,
  contact_label: 'Falar com o suporte', contact_type: 'whatsapp', contact_value: '',
  contact_bg: '#25a55f', contact_text: '#ffffff',
  max_width: 720, gap: 24,
};

/** Link real do contato alternativo, ou null quando o administrador ainda não informou um destino válido. */
export function serviceContactHref(locator: Pick<ServiceLocator, 'contact_type' | 'contact_value'>): string | null {
  const value = locator.contact_value.trim();
  if (!value) return null;
  if (locator.contact_type === 'whatsapp') {
    const digits = value.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
  }
  if (locator.contact_type === 'phone') {
    const digits = value.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15 ? `tel:${value.startsWith('+') ? '+' : ''}${digits}` : null;
  }
  return /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value) ? value : null;
}

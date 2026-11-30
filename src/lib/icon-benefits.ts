import { z } from 'zod';
const color=z.string().regex(/^#[0-9a-f]{6}$/i).optional();
export const iconBenefitSchema=z.object({
  id:z.string().min(1).max(80), enabled:z.boolean(), icon:z.string().max(40),
  title:z.string().max(160), description:z.string().max(1000),
  icon_color:color, title_color:color, description_color:color,
  icon_size:z.number().int().min(16).max(80).optional(),
  title_size:z.number().int().min(12).max(36).optional(),
  description_size:z.number().int().min(10).max(28).optional(),
  gap:z.number().int().min(0).max(48).optional(), spacing:z.number().int().min(0).max(80).optional(),
});
export const iconBenefitsStyleSchema=z.object({
  finish:z.enum(['standard','luminous']).optional(),
  vivellar_version:z.literal(1).optional(),
  card_radius:z.number().int().min(0).max(32).optional(),
  card_padding:z.number().int().min(8).max(32).optional(),
  heading_weight:z.enum(['400','500','600','700','800']),
  title_color:color, description_color:color,
  title_size:z.number().int().min(12).max(36), description_size:z.number().int().min(10).max(28),
  gap:z.number().int().min(0).max(48), spacing:z.number().int().min(0).max(80),
  padding_top:z.number().int().min(0).max(120), padding_bottom:z.number().int().min(0).max(120),
});
export type IconBenefit=z.infer<typeof iconBenefitSchema>;
export const DEFAULT_BENEFITS_STYLE={heading_weight:'700' as const,title_size:20,description_size:16,gap:20,spacing:24,padding_top:32,padding_bottom:32};
export const DEFAULT_ICON_BENEFITS = [
    ['shield-check','Qualidade Superior','Controle de qualidade rigoroso em todas as etapas da produção.'],
    ['truck','Entrega Expressa','Logística inteligente para você receber seus produtos mais rápido.'],
    ['tag','Melhor Preço','Compre direto da fábrica com condições exclusivas de pagamento.'],
    ['heart','Atendimento Humanizado','Suporte direto por WhatsApp e telefone para todas as suas dúvidas.'],
    ['wrench','Peças Genuínas','Amplo estoque de peças de reposição originais Praxis.'],
    ['shield-check','Garantia de Fábrica','Todos os produtos com garantia de fábrica e assistência técnica nacional.'],
  ] as const;
export function createIconBenefits():IconBenefit[]{
  return DEFAULT_ICON_BENEFITS.map(([icon,title,description])=>({id:crypto.randomUUID(),enabled:true,icon,title,description}));
}
export function visibleIconBenefits(items:IconBenefit[]){return items.filter(item=>item.enabled);}

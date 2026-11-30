import { Crown, Flame, Flag, Gift, Heart, ShieldCheck, Sparkles, Star, Tag, Truck, Zap } from 'lucide-react';
import { visibleBadges, type ProductBadge, type ProductCatalog } from '@/lib/product-catalog';

export const PRODUCT_BADGE_ICONS = { truck: Truck, star: Star, sparkles: Sparkles, shield: ShieldCheck, zap: Zap, tag: Tag, flag: Flag, heart: Heart, gift: Gift, crown: Crown, flame: Flame };
export const PRODUCT_BADGE_ICON_LABELS: Record<string, string> = { none: 'Sem ícone', truck: 'Caminhão', star: 'Estrela', sparkles: 'Brilho', shield: 'Escudo', zap: 'Raio', tag: 'Etiqueta', flag: 'Bandeira', heart: 'Coração', gift: 'Presente', crown: 'Coroa', flame: 'Chama' };

/** Shared by the editor and public page: previews use exactly the same chip. */
export function ProductBadgeChip({ badge }: { badge: ProductBadge }) {
  const Icon = badge.icon === 'none' ? null : PRODUCT_BADGE_ICONS[badge.icon as keyof typeof PRODUCT_BADGE_ICONS] ?? Tag;
  return <span role="listitem" className="inline-flex min-h-6 max-w-full items-center gap-1 rounded border px-1.5 py-1"
    style={{ color: badge.color, background: badge.bg ?? 'transparent', borderColor: badge.bg ?? badge.color, fontFamily: 'inherit', fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}>
    {Icon && <Icon size={13} strokeWidth={1.8} aria-hidden className="shrink-0" />}
    <span className="min-w-0 [overflow-wrap:anywhere]">{badge.text}</span>
  </span>;
}

export function ProductBadges({ catalog }: { catalog?: ProductCatalog | null | undefined }) {
  const badges = visibleBadges(catalog);
  if (!badges.length) return null;
  return <div data-product-badges role="list" aria-label="Destaques do produto" className="mb-3 flex min-w-0 flex-wrap items-center gap-1.5">
    {badges.map((badge, i) => <ProductBadgeChip key={i} badge={badge} />)}
  </div>;
}

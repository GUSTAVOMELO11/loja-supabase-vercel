import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { benefitShades } from '@/lib/benefit-icons';

/** Same catalog glyph, with a scoped metallic stroke; no extra image requests. */
export function LuminousHomeIcon({ Icon, color, className, iconId }: {
  Icon: LucideIcon; color: string; className?: string; iconId?: string;
}) {
  const id = `home-icon-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const shades = benefitShades(color);
  return <Icon aria-hidden="true" focusable="false" className={`luminous-home-icon ${className??''}`} data-collection-icon={iconId} strokeWidth={1.9} stroke={`url(#${id})`} style={{ color }}>
    <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="24">
      <stop offset="0" stopColor={shades.light}/><stop offset="0.32" stopColor={color}/>
      <stop offset="0.72" stopColor={shades.dark}/><stop offset="1" stopColor={shades.light}/>
    </linearGradient></defs>
  </Icon>;
}

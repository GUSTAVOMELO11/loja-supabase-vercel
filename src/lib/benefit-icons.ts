/**
 * Biblioteca de ícones do "Card de benefícios" (Tema Vision · Compra e pagamento).
 * Módulo puro (sem React): ids, rótulos, estilos e utilitários de cor usados pelo renderer e pelo editor.
 * Os ids reaproveitam os da biblioteca Informações e Garantias, então benefícios já salvos continuam válidos.
 */

/** Estilos de ícone: "line" = ícone simples atual; "minimal" = premium em selo circular; "3d" = tridimensional. */
export const BENEFIT_ICON_STYLES = ['line', 'minimal', '3d'] as const;
export type BenefitIconStyle = (typeof BENEFIT_ICON_STYLES)[number];

/** Ícones oferecidos no seletor do benefício, na ordem exibida. */
export const BENEFIT_ICON_OPTIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'truck', label: 'Caminhão (frete)' },
  { id: 'package', label: 'Caixa (entrega)' },
  { id: 'tracking', label: 'Rastreamento' },
  { id: 'shield', label: 'Escudo (compra segura)' },
  { id: 'lock', label: 'Cadeado (dados protegidos)' },
  { id: 'credit-card', label: 'Cartão' },
  { id: 'warranty', label: 'Garantia' },
  { id: 'return', label: 'Devolução' },
  { id: 'rotate-both', label: 'Troca' },
  { id: 'gift', label: 'Presente' },
  { id: 'clock', label: 'Relógio (agilidade)' },
  { id: 'headset', label: 'Atendimento' },
  { id: 'percent', label: 'Desconto' },
];

/** Ícones com desenho tridimensional próprio; ids antigos fora da lista usam o selo premium minimalista. */
export const BENEFIT_3D_ICONS = ['truck', 'cart', 'package', 'tracking', 'shield', 'lock', 'credit-card', 'warranty', 'return', 'rotate-both', 'gift', 'clock', 'headset', 'percent'] as const;
export function hasBenefit3d(id: string): boolean {
  return (BENEFIT_3D_ICONS as readonly string[]).includes(id);
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [0, 0, 0];
}
const toHex = (rgb: number[]) => `#${rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

/** Mistura `hex` com `target` (0 = cor original, 1 = target). */
export function mixHex(hex: string, target: string, amount: number): string {
  const a = parseHex(hex), b = parseHex(target);
  const t = Math.max(0, Math.min(1, amount));
  return toHex(a.map((v, i) => v + (b[i]! - v) * t));
}

/** Tons derivados de uma cor base para iluminação e sombra dos ícones. */
export function benefitShades(base: string) {
  return {
    base,
    light: mixHex(base, '#ffffff', 0.42),
    lighter: mixHex(base, '#ffffff', 0.72),
    tint: mixHex(base, '#ffffff', 0.92),
    dark: mixHex(base, '#000000', 0.32),
    darker: mixHex(base, '#000000', 0.55),
  };
}

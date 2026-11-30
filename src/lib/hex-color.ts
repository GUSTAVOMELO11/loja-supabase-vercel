/**
 * Normaliza um código de cor digitado ou colado ("#440125", "440125", " #F7F0F8 ", "#abc").
 * Retorna sempre "#rrggbb" em minúsculas, ou null quando não for um código HEX válido.
 */
export function normalizeHex(input: string | null | undefined): string | null {
  if (!input) return null;
  const raw = input.trim().replace(/^['"`]+|['"`;,]+$/g, '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(raw)) return `#${raw.toLowerCase()}`;
  if (/^[0-9a-f]{3}$/i.test(raw)) return `#${raw.split('').map(c => c + c).join('').toLowerCase()}`;
  return null;
}

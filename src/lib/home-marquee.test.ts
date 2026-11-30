import { describe, expect, it } from 'vitest';
import { MARQUEE_LOOK_DEFAULTS, marqueeLookSchema, marqueeSpacingSchema, resolveMarqueeSpacing, resolveMarqueeLook, visibleMarqueeItems, type MarqueeLook } from './home-marquee';

const full: MarqueeLook = { ...MARQUEE_LOOK_DEFAULTS, items: [] };

describe('Distância do texto rolante ao banner', () => {
  it('preserva os 20px existentes quando não configurado', () => {
    expect(resolveMarqueeSpacing({})).toEqual({ mobile: 20, desktop: 20 });
  });
  it('permite colar no banner do celular sem alterar o computador', () => {
    expect(resolveMarqueeSpacing({ marquee_spacing: { mobile: 0 } })).toEqual({ mobile: 0, desktop: 20 });
  });
  it('mantém valores separados nos dois dispositivos e aceita os limites', () => {
    const saved = marqueeSpacingSchema.parse({ mobile: 0, desktop: 40 });
    expect(resolveMarqueeSpacing({ marquee_spacing: saved })).toEqual({ mobile: 0, desktop: 40 });
    expect(marqueeSpacingSchema.safeParse({ mobile: -1 }).success).toBe(false);
    expect(marqueeSpacingSchema.safeParse({ desktop: 41 }).success).toBe(false);
  });
});

describe('Texto rolante da Página Inicial (aparência avançada)', () => {
  it('sem marquee_look salvo, devolve null e a faixa clássica continua', () => {
    expect(resolveMarqueeLook({ marquee_items: ['A'] })).toBeNull();
    expect(resolveMarqueeLook({})).toBeNull();
  });
  it('com marquee_look vazio de itens, preserva os textos antigos como mensagens', () => {
    const c = resolveMarqueeLook({ marquee_look: full, marquee_items: ['Frete grátis', 'Pix'] })!;
    expect(c.items.map(i => i.text)).toEqual(['Frete grátis', 'Pix']);
    expect(c.items.every(i => i.enabled)).toBe(true);
  });
  it('itens do modo avançado têm prioridade sobre os textos antigos', () => {
    const look: MarqueeLook = { ...full, items: [{ id: 'a', text: 'BLACK FRIDAY', icon: 'flame', enabled: true, highlight: '#ff4fa3' }] };
    const c = resolveMarqueeLook({ marquee_look: look, marquee_items: ['Antigo'] })!;
    expect(c.items.map(i => i.text)).toEqual(['BLACK FRIDAY']);
    expect(c.items[0]!.highlight).toBe('#ff4fa3');
  });
  it('mostra só mensagens ativas com texto', () => {
    const look: MarqueeLook = { ...full, items: [{ id: 'a', text: 'Ok', icon: null, enabled: true }, { id: 'b', text: 'X', icon: null, enabled: false }, { id: 'c', text: ' ', icon: null, enabled: true }] };
    expect(visibleMarqueeItems(look).map(m => m.id)).toEqual(['a']);
  });
  it('campos ausentes ganham os padrões discretos', () => {
    const partial = { animate: true, paused: false, direction: 'rtl', items: [] } as never;
    const c = resolveMarqueeLook({ marquee_look: partial })!;
    expect(c.separator).toBe('star');
    expect(c.fx_icon_glow).toBe(false);
    expect(c.mobile.height).toBe(40);
    expect(c.desktop.speed).toBe(60);
  });
  it('aceita os separadores novos e rejeita links inseguros', () => {
    for (const sep of ['glow', 'line', 'circle'] as const) {
      expect(marqueeLookSchema.safeParse({ ...full, separator: sep }).success).toBe(true);
    }
    const bad: MarqueeLook = { ...full, items: [{ id: 'a', text: 'x', icon: null, enabled: true, link: 'javascript:alert(1)' }] };
    expect(marqueeLookSchema.safeParse(bad).success).toBe(false);
  });
  it('efeitos visuais vêm desligados por padrão', () => {
    expect(MARQUEE_LOOK_DEFAULTS.fx_icon_glow).toBe(false);
    expect(MARQUEE_LOOK_DEFAULTS.fx_sep_glow).toBe(false);
    expect(MARQUEE_LOOK_DEFAULTS.fx_text_shadow).toBe(false);
  });
});

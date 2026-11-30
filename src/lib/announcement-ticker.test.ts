import { describe, expect, it } from 'vitest';
import { resolveTicker, tickerDuration, tickerRepeats, tickerSchema, TICKER_DEFAULTS, visibleTickerMessages } from './announcement-ticker';

describe('Barra de Avisos Animada', () => {
  it('desligada ou ausente não aparece', () => {
    expect(resolveTicker(undefined)).toBeNull();
    expect(resolveTicker({ enabled: false })).toBeNull();
  });
  it('não cria mensagens automaticamente', () => { expect(TICKER_DEFAULTS.messages).toEqual([]); });
  it('mostra só mensagens ativas com texto', () => {
    const c = resolveTicker({ enabled: true, messages: [{ id: 'a', text: 'FRETE', icon: 'truck', enabled: true }, { id: 'b', text: 'X', icon: null, enabled: false }, { id: 'c', text: ' ', icon: null, enabled: true }] })!;
    expect(visibleTickerMessages(c).map(m => m.id)).toEqual(['a']);
  });
  it('repete o grupo ao menos 2 vezes e a velocidade define a duração', () => {
    expect(tickerRepeats(20)).toBe(2);
    expect(tickerRepeats(1)).toBe(12);
    expect(tickerDuration(600, 60)).toBe(10);
  });
  it('rejeita links que não são internos ou https', () => {
    const bad = { ...TICKER_DEFAULTS, messages: [{ id: 'a', text: 'x', icon: null, enabled: true, link: 'javascript:alert(1)' }] };
    expect(tickerSchema.safeParse(bad).success).toBe(false);
    expect(tickerSchema.safeParse({ ...bad, messages: [{ ...bad.messages[0], link: '/rastrear-pedido' }] }).success).toBe(true);
  });
  it('configurações antigas ganham os novos campos com padrões discretos', () => {
    const old = { enabled: true, animate: true, paused: false, direction: 'rtl', bg: '#000000', text_color: '#ffffff', icon_color: '#a0216e', separator_color: '#a0216e', border_color: '#1f1f1f', border_width: 0, font: 'current', font_weight: 800, letter_spacing: 2, uppercase: true, gap: 32, padding_x: 0, align: 'center', icon_size: 14, icon_gap: 6, icon_position: 'before', separator: 'dot', mobile: { enabled: true, height: 30, font_size: 11, speed: 45 }, desktop: { enabled: true, height: 32, font_size: 12, speed: 60 }, messages: [] } as const;
    const c = resolveTicker(old as never)!;
    expect(c.highlight_color).toBe('#ff4fa3');
    expect(c.icon_stroke).toBe(20);
    expect(c.icon_fill).toBe(false);
    expect(c.separator_size).toBe(12);
    expect(c.separator_gap).toBe(0);
    expect(c.fx_icon_glow).toBe(false);
    expect(c.fx_sep_glow).toBe(false);
    expect(c.fx_text_glow).toBe(false);
  });
  it('aceita os novos separadores e destaque por mensagem', () => {
    for (const sep of ['glow', 'line'] as const) {
      expect(tickerSchema.safeParse({ ...TICKER_DEFAULTS, separator: sep }).success).toBe(true);
    }
    const c = resolveTicker({ enabled: true, messages: [{ id: 'a', text: 'BLACK FRIDAY', icon: null, enabled: true, highlight: true }] })!;
    expect(c.messages[0]!.highlight).toBe(true);
  });
  it('efeitos visuais vêm desligados por padrão', () => {
    expect(TICKER_DEFAULTS.fx_icon_glow).toBe(false);
    expect(TICKER_DEFAULTS.fx_sep_glow).toBe(false);
    expect(TICKER_DEFAULTS.fx_text_glow).toBe(false);
  });
});

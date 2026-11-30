import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PayOption, ncVars } from './NcParts';
import { resolveNewCheckout } from '@/lib/new-checkout';

const cfg = resolveNewCheckout(undefined);

/** O objeto de estilo do card, direto do componente (o jsdom descarta valores var() em alguns campos). */
const cardStyle = (on: boolean) => (PayOption({ on, onClick: () => undefined, icon: <svg />, label: 'Pix', badge: null, children: null })
  .props as { style: Record<string, string> }).style;

/** Renderiza o card dentro do contêiner que aplica as variáveis CSS do checkout. */
function card(on: boolean) {
  const { container } = render(<div style={ncVars(cfg)}>
    <PayOption on={on} onClick={() => undefined} icon={<svg />} label="Pix" badge="8% de desconto"><p>conteúdo</p></PayOption>
  </div>);
  const el = (container.firstElementChild as HTMLElement).firstElementChild as HTMLElement;
  return { dot: el.querySelector('button > span[aria-hidden] > span'), text: el.textContent ?? '' };
}

describe('card de pagamento selecionado', () => {
  it('selecionar não muda a borda, o fundo, o raio nem a sombra do card', () => {
    expect(cardStyle(true)).toEqual(cardStyle(false));
    expect(cardStyle(true)['border']).toContain('var(--nc-pay-border)');
    expect(JSON.stringify(cardStyle(true))).not.toContain('--nc-accent');
  });

  it('o ponto interno do botão circular aparece só quando o método está selecionado', () => {
    expect(card(true).dot).not.toBeNull();
    expect(card(false).dot).toBeNull();
  });

  it('o conteúdo do método continua dentro do card e só aparece quando selecionado', () => {
    expect(card(true).text).toContain('conteúdo');
    expect(card(false).text).not.toContain('conteúdo');
    expect(card(true).text).toContain('8% de desconto');
  });

  it('as variáveis do checkout carregam as configurações dos cards de pagamento', () => {
    const v = ncVars(cfg) as unknown as Record<string, string>;
    expect(v['--nc-pay-border']).toBe('#d1d5db');
    expect(v['--nc-pay-border-w']).toBe('1px');
    expect(v['--nc-pay-border-style']).toBe('solid');
    expect(v['--nc-pay-radius']).toBe('12px');
    expect(v['--nc-pay-gap']).toBe('12px');
    expect(v['--nc-radio-size']).toBe('18px');
    expect(v['--nc-radio-color']).toBe('#440125');
  });
});

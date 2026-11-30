import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { NcSummary, brlMinus, type NcSummaryItem, type NcSummaryLine } from './NcSummary';
import { ncVars } from './NcParts';
import { resolveNewCheckout, type NcResolved } from '@/lib/new-checkout';

const cfg = resolveNewCheckout(undefined);

const item = (over: Partial<NcSummaryItem> = {}): NcSummaryItem => ({
  id: 'p1', image: null, title: 'Kit Lifting Facial', quantity: 1, maxQuantity: 8,
  lineCents: 9990, previousCents: 17970, onQuantity: () => undefined, ...over,
});

const lines: NcSummaryLine[] = [
  { label: 'Subtotal:', value: 'R$ 99,90' },
  { label: 'Entrega:', value: 'R$ 9,90' },
  { label: 'Cupom:', value: 'R$ -9,99', green: true },
  { label: 'Desconto Pix:', value: 'R$ -4,50', green: true },
];

/** O formatador brasileiro usa espaço inseparável; normaliza para comparar em texto. */
const plain = (n: Element | DocumentFragment | null) => (n?.textContent ?? '').replace(/[\u00a0\u202f\u2009]/g, ' ');

/** Renderiza o resumo dentro do contêiner que aplica as variáveis CSS do checkout. */
function show(props: Partial<React.ComponentProps<typeof NcSummary>> = {}) {
  const { container } = render(<div style={ncVars(cfg)}>
    <NcSummary cfg={cfg} open onToggle={() => undefined} itemCount={1} items={[item()]} lines={lines}
      totalCents={9531} totalOnPix savingsCents={1449} {...props} />
  </div>);
  return { container, text: plain(container) };
}

describe('resumo do pedido expandido', () => {
  it('mostra título, contagem de produtos, produto, valores, total e selo de economia', () => {
    const { text } = show();
    expect(text).toContain('Resumo do pedido');
    expect(text).toContain('Produtos no carrinho: 01');
    expect(text).toContain('Kit Lifting Facial');
    expect(text).toContain('Subtotal:');
    expect(text).toContain('Entrega:');
    expect(text).toContain('Cupom:');
    expect(text).toContain('Desconto no Pix:');
    expect(text).toContain('Valor total:');
    expect(text).toContain('R$ 95,31');
    expect(text).toContain('No Pix');
    expect(text).toContain('Você economizou R$ 14,49');
  });

  it('risca o preço de comparação só quando ele é maior que o preço cobrado', () => {
    expect(show().text).toContain('R$ 179,70');
    const same = show({ items: [item({ previousCents: 9990 })] });
    expect(same.container.querySelector('s')).toBeNull();
    expect(same.text).not.toContain('R$ 179,70');
  });

  it('esconde o selo de economia quando não há economia real e quando o editor desliga o selo', () => {
    expect(show({ savingsCents: 0 }).text).not.toContain('Você economizou');
    const off = resolveNewCheckout({ summary: { show_savings: false } });
    expect(show({ savingsCents: 1449, cfg: off }).text).not.toContain('Você economizou');
  });

  it('não mostra "NO PIX" quando o total é do cartão', () => {
    const { text } = show({ totalOnPix: false, totalCents: 10980, savingsCents: 0 });
    expect(text).not.toContain('No Pix');
    expect(text).toContain('R$ 109,80');
  });

  it('mostra as parcelas abaixo do total quando o cartão está selecionado', () => {
    const { text } = show({ totalOnPix: false, totalCents: 13790, savingsCents: 0, installmentText: '3x de R$ 45,97' });
    expect(text).toContain('3x de R$ 45,97');
    expect(text).not.toContain('No Pix');
  });
});

describe('resumo do pedido recolhido', () => {
  it('mantém título, contagem e total e esconde produtos, valores e selo', () => {
    const { text } = show({ open: false });
    expect(text).toContain('Resumo do pedido');
    expect(text).toContain('Produtos no carrinho: 01');
    expect(text).toContain('R$ 95,31');
    expect(text).not.toContain('Kit Lifting Facial');
    expect(text).not.toContain('Subtotal:');
    expect(text).not.toContain('Você economizou');
  });

  it('a seta recolhe e depois abre o resumo', () => {
    const onToggle = vi.fn();
    const { container } = show({ onToggle });
    fireEvent.click(within(container).getByRole('button', { name: 'Fechar resumo do pedido' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    const closed = render(<div style={ncVars(cfg)}>
      <NcSummary cfg={cfg} open={false} onToggle={onToggle} itemCount={1} items={[item()]} lines={lines} totalCents={9531} totalOnPix savingsCents={1449} />
    </div>);
    expect(plain(closed.container)).not.toContain('Subtotal:');
    fireEvent.click(within(closed.container).getByRole('button', { name: 'Abrir resumo do pedido' }));
    expect(onToggle).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[aria-expanded="true"]')).not.toBeNull();
  });
});

describe('controle de quantidade do resumo', () => {
  it('aumenta e diminui usando a função de quem monta o item', () => {
    const onQuantity = vi.fn();
    show({ items: [item({ quantity: 2, onQuantity })] });
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
    expect(onQuantity).toHaveBeenLastCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir quantidade' }));
    expect(onQuantity).toHaveBeenLastCalledWith(1);
  });

  it('trava em 1 e no limite de estoque', () => {
    const onQuantity = vi.fn();
    const min = show({ items: [item({ quantity: 1, maxQuantity: 3, onQuantity })] });
    expect(within(min.container).getByRole('button', { name: 'Diminuir quantidade' })).toBeDisabled();
    fireEvent.click(within(min.container).getByRole('button', { name: 'Aumentar quantidade' }));
    expect(onQuantity).toHaveBeenLastCalledWith(2);
    const max = show({ items: [item({ quantity: 3, maxQuantity: 3, onQuantity })] });
    expect(within(max.container).getByRole('button', { name: 'Aumentar quantidade' })).toBeDisabled();
  });

  it('item sem quantidade editável (oferta) oferece remover em vez de somar', () => {
    const onRemove = vi.fn();
    const { container } = show({ items: [item({ onQuantity: undefined, onRemove })] });
    expect(container.querySelector('[aria-label="Aumentar quantidade"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Remover/i }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});

describe('resumo com dois produtos', () => {
  it('lista os dois itens e a contagem certa', () => {
    const { text } = show({
      itemCount: 2,
      items: [item(), item({ id: 'p2', title: 'Sérum Noturno', lineCents: 5990, previousCents: 0 })],
      lines: [...lines, { label: 'Entrega:', value: 'Grátis', green: true }],
    });
    expect(text).toContain('Kit Lifting Facial');
    expect(text).toContain('Sérum Noturno');
    expect(text).toContain('R$ 59,90');
    expect(text).toContain('Produtos no carrinho: 02');
  });
});

describe('configuração do resumo', () => {
  it('o valor de desconto sai no formato da referência', () => {
    expect(brlMinus(1103)).toBe('R$ -11,03');
    expect(brlMinus(999)).toBe('R$ -9,99');
  });


  it('os padrões trazem o selo de economia ligado com o texto da referência', () => {
    const c: NcResolved = resolveNewCheckout(undefined);
    expect(c.summary.show_savings).toBe(true);
    expect(c.summary.savings_text).toBe('Você economizou');
  });

  it('o texto do selo pode ser trocado no editor', () => {
    const c = resolveNewCheckout({ summary: { savings_text: 'Você economizou muito' } });
    expect(show({ cfg: c }).text).toContain('Você economizou muito R$ 14,49');
  });
});


describe('preços unitários e unidades reais', () => {
  it('quatro unidades mantêm preço unitário 89,90 e subtotal 359,60', () => {
    const { container, text } = show({ itemCount: 4,
      items: [item({ quantity: 4, lineCents: 35960, previousCents: 55920 })],
      lines: [{ label: 'Subtotal:', value: 'R$ 359,60' }], totalCents: 32364, savingsCents: 3596 });
    const prices = Array.from(container.querySelectorAll('[data-price]')).map(plain);
    expect(prices).toEqual(['R$ 89,90', 'R$ 323,64']);
    expect(plain(container.querySelector('s'))).toBe('R$ 139,80');
    expect(text).toContain('04');
    expect(text).toContain('R$ 359,60');
    expect(text).toContain('R$ 35,96');
  });

  it('o X apenas recolhe, sem remover itens', () => {
    const onRemove = vi.fn(); const onToggle = vi.fn();
    const { container } = show({ onToggle, items: [item({ onRemove })] });
    fireEvent.click(within(container).getByRole('button', { name: 'Fechar resumo do pedido' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createProductInfo, INFO_CARDS_VERSION, normalizeProductInfo, productInfoSchema } from '@/lib/product-info';
import { ProductInfoSection } from './ProductInfoSection';

describe('Compact product information cards', () => {
  it('applies current card appearance and keeps vector gradient IDs unique', () => {
    const config = { ...createProductInfo(), show_accordion: false, card_appearance: { border_width: 0, radius: 18, glow: false, shadow: false, icon_style: '3d' as const, icon_size: 38 } };
    const { container } = render(<ProductInfoSection config={config} product={{} as never} store={{ home: { product_purchase: { model: 'vision', vision: { cart_bg: '#dc5700' } } } } as never} />);
    const cards = container.querySelector('.product-info-compact-cards') as HTMLElement;
    expect(cards.style.getPropertyValue('--info-card-accent')).toBe('#202124');
    expect(cards.style.getPropertyValue('--info-card-border-width')).toBe('0px');
    expect(cards.style.getPropertyValue('--info-card-radius')).toBe('18px');
    expect(cards.style.getPropertyValue('--info-card-icon-size')).toBe('38px');
    expect(cards.dataset['glow']).toBe('false');
    expect(cards.dataset['shadow']).toBe('false');
    expect(cards.querySelectorAll('[data-benefit-icon="3d"]')).toHaveLength(2);
    const ids = Array.from(cards.querySelectorAll('defs [id]'), el => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(cards.querySelectorAll('img')).toHaveLength(0);
  });

  it('renders the reference cards and keeps linked descriptions expandable', () => {
    const config = createProductInfo();
    const { container } = render(<ProductInfoSection config={config} product={{ catalog: { description_html: '<p>Descrição real do produto</p>' } } as never} store={{ policies: { refund: 'Política real da loja' } } as never} />);
    expect(container.querySelectorAll('[data-info-card="compact"]')).toHaveLength(2);
    expect(screen.getByText('Frete Grátis')).toBeVisible();
    expect(screen.getByText('Devoluções Grátis')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Descrição' }));
    expect(screen.getByText('Descrição real do produto')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Devolução' }));
    expect(screen.getByText('Política real da loja')).toBeVisible();
  });

  it('removes retired card settings from older drafts and keeps their real tab content', () => {
    const old = { added: true, cards: [{ id: 'old', enabled: true, icon: 'package', title: 'Envio rápido', description: 'Texto antigo', model: 'highlight', bg: '#e4ecd8' }], card_style: { premium: true }, items: [{ id: 'description', enabled: true, icon: 'document', title: 'Minha descrição', source: 'custom', content: 'Meu conteúdo' }] };
    const config = productInfoSchema.parse(old);
    expect(config.cards_version).toBe(INFO_CARDS_VERSION);
    expect(config.cards?.map(card => card.title)).toEqual(['Frete Grátis', 'Devoluções Grátis']);
    expect(config).not.toHaveProperty('card_style');
    expect(config.cards?.[0]).not.toHaveProperty('model');
    expect(config.cards?.[0]).not.toHaveProperty('bg');
    expect(config.items?.[0]).toMatchObject({ title: 'Minha descrição', content: 'Meu conteúdo' });
    const { container } = render(<ProductInfoSection config={config} product={{} as never} store={{} as never} />);
    expect(container).not.toHaveTextContent('Envio rápido');
    expect(container.querySelector('[data-info-card="highlight"]')).toBeNull();
    expect(normalizeProductInfo(config)).toEqual(config);
  });

  it('preserves later edits, deletions and visibility of the new compact cards', () => {
    const config = createProductInfo();
    config.cards![0]!.title = 'Meu frete';
    config.cards![1]!.enabled = false;
    const parsed = productInfoSchema.parse(config);
    expect(parsed.cards?.[0]?.title).toBe('Meu frete');
    const { container, rerender } = render(<ProductInfoSection config={{ ...parsed, show_accordion: false }} product={{} as never} store={{} as never} />);
    expect(screen.getByText('Meu frete')).toBeVisible();
    expect(screen.queryByText('Devoluções Grátis')).not.toBeInTheDocument();
    rerender(<ProductInfoSection config={{ ...parsed, show_cards: false, show_accordion: false }} product={{} as never} store={{} as never} />);
    expect(container).toBeEmptyDOMElement();
    expect(productInfoSchema.parse({ ...parsed, cards: [] }).cards).toEqual([]);
  });
});

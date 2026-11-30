import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { applyInfoCardModel, infoCardSchema, type InfoCard } from '@/lib/product-info';
import { ProductInfoSection } from './ProductInfoSection';

const original: InfoCard = { id: 'shipping', enabled: true, title: 'Envio rápido', description: 'Texto configurado pela loja.', icon: 'package' };
describe('informative card models', () => {
  it('preserves content, identity, visibility and icon while applying a validated model', () => {
    for (const model of ['minimalist', 'highlight'] as const) {
      const card = infoCardSchema.parse(applyInfoCardModel(original, model));
      expect(card).toMatchObject({ id: original.id, title: original.title, description: original.description, enabled: true, icon: 'package', model });
    }
    expect(original.model).toBeUndefined();
  });
  it('allows different models and highlight colors in the same section', () => {
    const cards = [applyInfoCardModel(original, 'minimalist'), applyInfoCardModel({ ...original, id: 'security', title: 'Pagamento seguro', icon: 'shield' }, 'highlight', 'green')];
    const { container } = render(<ProductInfoSection config={{ added: true, cards, show_accordion: false }} product={{} as never} store={{} as never} />);
    expect(container.querySelector('[data-info-card="minimalist"]')).not.toBeNull();
    expect(container.querySelector('[data-info-card="highlight"]')).not.toBeNull();
    expect(container.textContent).toContain('Texto configurado pela loja.');
    expect(cards[1]!.icon_color).toBe('#2f8b45');
    expect(cards[0]!.bg).toBe('#ffffff');
  });
  it('keeps hidden cards hidden and legacy cards valid without a model', () => {
    expect(infoCardSchema.parse(original).model).toBeUndefined();
    const { container } = render(<ProductInfoSection config={{ added: true, cards: [{ ...applyInfoCardModel(original, 'highlight'), enabled: false }], show_accordion: false }} product={{} as never} store={{} as never} />);
    expect(container.innerHTML).toBe('');
  });
});

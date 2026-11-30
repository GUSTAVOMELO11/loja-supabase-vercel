import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProductBadges } from './ProductBadges';
import { productBadgeSchema } from '@/lib/product-catalog';

const badge = { text: 'Mais vendido', icon: 'star', color: '#ffffff', bg: '#652541', visible: true };
describe('per-product icon badges', () => {
  it('validates and preserves the background when saved, including legacy badges without it', () => {
    expect(productBadgeSchema.parse(badge)).toEqual(badge);
    expect(productBadgeSchema.parse({ text: 'Antigo', icon: 'truck', color: '#16a34a', visible: true }).bg).toBeUndefined();
    expect(productBadgeSchema.safeParse({ ...badge, bg: 'invalid' }).success).toBe(false);
  });
  it('renders only visible non-empty badges in the saved order', () => {
    const { container } = render(<ProductBadges catalog={{ badges: [badge, { ...badge, text: 'Oculto', visible: false }, { ...badge, text: ' ' }, { ...badge, text: 'Black Friday', icon: 'none' }] }} />);
    expect(container.textContent).toBe('Mais vendidoBlack Friday');
    expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(2);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(renderToStaticMarkup(<ProductBadges catalog={{ badges: [badge] }} />)).toContain('background:#652541');
  });
  it('does not inherit another product’s badges and does not seed example promotions', () => {
    const { container, rerender } = render(<ProductBadges catalog={{ badges: [badge] }} />);
    expect(container.textContent).toContain('Mais vendido');
    rerender(<ProductBadges catalog={{}} />);
    expect(container.innerHTML).toBe('');
  });
  it('renders user-entered markup as text instead of executing it', () => {
    const { container } = render(<ProductBadges catalog={{ badges: [{ ...badge, text: '<script>alert(1)</script>' }] }} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>');
  });
});

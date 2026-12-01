import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StoreSettings } from '@/lib/product-types';
vi.mock('./SnHeaderPremium', () => ({ SnHeaderPremium: ({ store }: { store: StoreSettings }) => <header data-testid="modern-header">{store.name}</header> }));
vi.mock('./AnnouncementTicker', () => ({ AnnouncementTicker: () => <aside>Anúncios</aside> }));
import { SnHeader } from './SnHeader';

describe('one storefront header', () => {
  it.each([undefined, 'premium', 'default', 'ourplace'])('uses Moderno even when saved header metadata is %s', model => {
    const store = { id: 'new-store', name: 'Florena', header: { model } } as unknown as StoreSettings;
    render(<SnHeader store={store} />);
    expect(screen.getAllByTestId('modern-header')).toHaveLength(1);
    expect(screen.getByRole('banner')).toHaveTextContent('Florena');
  });
});

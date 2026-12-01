import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeaderModelPreview } from './HeaderModelPreview';

afterEach(() => vi.unstubAllGlobals());
describe('modern header editor preview', () => {
  it('offers device previews without retired header choices', () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    render(<HeaderModelPreview store={{ id: 'new-store', name: 'Florena' }} />);
    expect(screen.getByRole('heading', { name: 'Cabeçalho Moderno' })).toBeVisible();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.queryByText('Cabeçalho Clássico')).not.toBeInTheDocument();
    expect(screen.queryByText('Cabeçalho Essencial')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Computador' }));
    expect(screen.getByRole('button', { name: 'Computador' })).toHaveAttribute('aria-pressed', 'true');
  });
});

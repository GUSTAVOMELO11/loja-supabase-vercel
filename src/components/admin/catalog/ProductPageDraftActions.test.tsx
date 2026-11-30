import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductPageDraftActions } from './ProductPageDraftActions';

describe('ações das seções no cadastro do produto', () => {
  it('opens the current product in the authenticated draft preview without publishing', () => {
    const bridge = { dirty: true, publishing: false, onPublish: vi.fn(), onPreviewInEditor: vi.fn() };
    render(<ProductPageDraftActions bridge={bridge} productSlug="mini-petit" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver prévia das alterações' }));
    expect(bridge.onPreviewInEditor).toHaveBeenCalledExactlyOnceWith('mini-petit');
    expect(bridge.onPublish).not.toHaveBeenCalled();
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar alterações das seções' }));
    expect(bridge.onPublish).toHaveBeenCalledTimes(1);
  });

  it.each([{ dirty: false, publishing: false }, { dirty: true, publishing: true }])('prevents duplicate or empty publication with %j', state => {
    const bridge = { ...state, onPublish: vi.fn(), onPreviewInEditor: vi.fn() };
    render(<ProductPageDraftActions bridge={bridge} productSlug="mini-petit" />);
    const publish = screen.getByRole('button', { name: 'Publicar alterações das seções' });
    expect(publish).toBeDisabled();
    fireEvent.click(publish);
    expect(bridge.onPublish).not.toHaveBeenCalled();
  });
});

import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ProductSectionFields } from './ProductCustomPagePanel';
import { createCustomSection, customSectionSchema, type CustomSection } from '@/lib/product-custom-page';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/review-purchase.functions', () => ({ verifyReviewPurchase: vi.fn() }));
const saved = vi.fn();
function Harness() {
  const [section, setSection] = useState<CustomSection>({ ...createCustomSection('videos'), autoplay: false, items: [
    { id: 'first', url: '/first.mp4', orientation: 'vertical' },
    { id: 'second', url: '/second.mp4', orientation: 'vertical' },
  ] });
  return <ProductSectionFields section={section} storeId="store-a" productId="product-a" upload={vi.fn()} onBack={vi.fn()} patch={change => {
    const next = { ...section, ...change }; saved(next); setSection(next);
  }} />;
}
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); });

describe('per-video playback editor', () => {
  it('saves silence and source-file times only on the chosen video, without changing its upload', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Vídeo 1' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Manter vídeo sem áudio' }));
    fireEvent.change(screen.getByLabelText('Começar em (segundos)'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Terminar em (segundos)'), { target: { value: '30' } });
    expect(screen.getByText('De 10 s a 30 s, em 1×: 20 s de demonstração.')).toBeInTheDocument();
    const result = customSectionSchema.parse(saved.mock.lastCall?.[0]);
    expect(result.items?.[0]).toMatchObject({ id: 'first', url: '/first.mp4', video_playback: { muted: true, start: 10, end: 30 } });
    expect(result.items?.[1]).toEqual({ id: 'second', url: '/second.mp4', orientation: 'vertical' });
    fireEvent.click(screen.getByRole('button', { name: 'Vídeo 2' }));
    expect(screen.getByRole('switch', { name: 'Manter vídeo sem áudio' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByLabelText('Começar em (segundos)')).toHaveValue(null);
  });

  it('explains an invalid range and permits restoring the original ending', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Vídeo 1' }));
    fireEvent.change(screen.getByLabelText('Começar em (segundos)'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('Terminar em (segundos)'), { target: { value: '10' } });
    expect(screen.getByRole('alert')).toHaveTextContent('O fim deve ser maior que o início do trecho.');
    expect(customSectionSchema.safeParse(saved.mock.lastCall?.[0]).success).toBe(false);
    fireEvent.change(screen.getByLabelText('Terminar em (segundos)'), { target: { value: '' } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(customSectionSchema.parse(saved.mock.lastCall?.[0]).items?.[0]?.video_playback?.end).toBeUndefined();
  });

  it('keeps the existing remove-upload action available alongside the new preview', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Vídeo 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover Vídeo' }));
    expect(saved.mock.lastCall?.[0].items[0].url).toBe('');
    expect(saved.mock.lastCall?.[0].items[1].url).toBe('/second.mp4');
  });
});

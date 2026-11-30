import { describe, it, expect } from 'vitest';
import { defaultPreviewProduct, previewComparePrice, previewImage, previewName, previewSummary } from './fonts-preview';

const base = { id: '1', slug: 'outro', name: 'Outro', title: '', subtitle: null, active: true, price: 100, previous_price: 0, media: [], description: [] };

describe('Prévia da Central de Fontes com produtos reais', () => {
  it('abre com a Praxis Petit quando ela existe na loja', () => {
    const praxis = { ...base, id: '2', slug: 'mini-maquina-praxis-petit', name: 'Mini Máquina Praxis Petit' };
    expect(defaultPreviewProduct([base, praxis])?.id).toBe('2');
    expect(defaultPreviewProduct([{ ...base, active: false }, { ...base, id: '3' }])?.id).toBe('3');
    expect(defaultPreviewProduct([])).toBeUndefined();
  });
  it('preço comparado só aparece quando é maior que o preço atual', () => {
    expect(previewComparePrice({ price: 137.9, previous_price: 419.9 })).toBe(419.9);
    expect(previewComparePrice({ price: 137.9, previous_price: 0 })).toBeNull();
    expect(previewComparePrice({ price: 137.9, previous_price: 137.9 })).toBeNull();
  });
  it('usa a primeira foto real e o título do catálogo', () => {
    expect(previewImage({ media: [{ type: 'video', url: 'v.mp4' }, { type: 'image', url: 'a.jpg' }] as never })).toBe('a.jpg');
    expect(previewImage({ media: [] })).toBeNull();
    expect(previewName({ name: 'Nome', title: 'Título' })).toBe('Título');
    expect(previewName({ name: 'Nome', title: '' })).toBe('Nome');
  });
  it('resumo vem só da descrição real, sem inventar texto', () => {
    expect(previewSummary({ description: [], catalog: null })).toBe('');
    expect(previewSummary({ description: [{ type: 'heading', text: 'T' }, { type: 'paragraph', text: 'Lava <b>rápido</b> &amp; fácil' }] })).toBe('Lava rápido & fácil');
    expect(previewSummary({ description: [], catalog: { description_html: '<p>Texto <em>rico</em></p>' } })).toBe('Texto rico');
    expect(previewSummary({ description: [{ type: 'paragraph', text: 'palavra '.repeat(60) }] }, 40).endsWith('…')).toBe(true);
  });
});

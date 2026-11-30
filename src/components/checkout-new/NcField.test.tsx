import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { fireEvent, render } from '@testing-library/react';
import { NcField } from './NcParts';

/** Renderiza um campo e devolve o input, o rótulo e o contêiner do rótulo. */
function field(props: Partial<Parameters<typeof NcField>[0]> = {}) {
  const onChange = vi.fn();
  const { container } = render(<NcField label="CPF" value="" onChange={onChange} placeholder="000.000.000-00" {...props} />);
  const input = container.querySelector('input') as HTMLInputElement;
  const label = container.querySelector('label > span') as HTMLElement;
  return { input, label, onChange, container };
}

/** Cor do rótulo, lida da renderização no servidor: o jsdom descarta valores var() do style. */
function labelColor(props: Partial<Parameters<typeof NcField>[0]> = {}) {
  const html = renderToString(<NcField label="CPF" value="" onChange={() => undefined} placeholder="000.000.000-00" {...props} />);
  const span = html.match(/<span[^>]*>/)?.[0] ?? '';
  return span.match(/color:\s*([^;"]+)/)?.[1]?.trim() ?? '';
}

describe('campo com exemplo de preenchimento', () => {
  it('o exemplo aparece como placeholder e o campo continua vazio', () => {
    const { input } = field();
    expect(input.placeholder).toBe('000.000.000-00');
    expect(input.value).toBe('');
  });

  it('o rótulo fica acima do exemplo, dentro do mesmo campo', () => {
    const { input, label } = field();
    expect(label.textContent).toBe('CPF');
    expect(label.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(input.closest('label')).not.toBeNull();
  });

  it('digitar substitui o exemplo sem gravá-lo como valor', () => {
    const { input, onChange } = field();
    fireEvent.change(input, { target: { value: '529.982.247-25' } });
    expect(onChange).toHaveBeenCalledWith('529.982.247-25');
    expect(input.placeholder).toBe('000.000.000-00');
  });

  it('com valor real, o input mostra o valor e não o exemplo', () => {
    const { input } = field({ value: '529.982.247-25' });
    expect(input.value).toBe('529.982.247-25');
    expect(input.value).not.toBe(input.placeholder);
  });

  it('erro deixa o rótulo na cor de erro e mantém a mensagem', () => {
    const { container } = field({ error: 'Informe um CPF válido.' });
    expect(labelColor({ error: 'Informe um CPF válido.' })).toBe('var(--nc-error)');
    expect(container.textContent).toContain('Informe um CPF válido.');
  });

  it('sem erro o rótulo usa a cor configurada e o tique verde aparece só quando válido', () => {
    expect(labelColor()).toBe('var(--nc-label)');
    expect(field().container.querySelector('svg')).toBeNull();
    expect(field({ valid: true }).container.querySelector('svg')).not.toBeNull();
  });
});

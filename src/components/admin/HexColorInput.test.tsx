import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HexColorInput } from './HexColorInput';

const paste = (el: HTMLElement, text: string) => fireEvent.paste(el, { clipboardData: { getData: () => text } });

describe('campo de código HEX do Editor Visual', () => {
  it('colar #440125 substitui o código anterior e atualiza a cor', () => {
    const onChange = vi.fn();
    render(<HexColorInput label="Cor do título" value="#111111" onChange={onChange} />);
    const input = screen.getByLabelText('Cor do título em código HEX') as HTMLInputElement;
    paste(input, '#440125');
    expect(onChange).toHaveBeenCalledWith('#440125');
    expect(input.value).toBe('#440125');
  });

  it('colar #F7F0F8 também funciona', () => {
    const onChange = vi.fn();
    render(<HexColorInput label="Fundo" value="#ffffff" onChange={onChange} />);
    paste(screen.getByLabelText('Fundo em código HEX'), ' #F7F0F8 ');
    expect(onChange).toHaveBeenCalledWith('#f7f0f8');
  });

  it('código inválido não altera a cor salva', () => {
    const onChange = vi.fn();
    render(<HexColorInput label="Botão" value="#111111" onChange={onChange} />);
    const input = screen.getByLabelText('Botão em código HEX');
    paste(input, 'vinho');
    expect(onChange).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });
});

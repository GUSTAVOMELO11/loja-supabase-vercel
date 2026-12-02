import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RichTextEditor } from './RichTextEditor';

const initial = '<h3>Pequenos consertos</h3><p>Texto antes da imagem</p><p><img src="/costura.webp" alt="Máquina"></p><p>Texto depois da imagem</p>';

function Harness() {
  const [value, setValue] = useState(initial);
  return <RichTextEditor value={value} onChange={setValue} beforeContent={<div>Seção separada do texto</div>} />;
}

function select(node: Node, start: number, end = start) {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); window.getSelection()?.removeAllRanges(); });

describe('product rich text editing', () => {
  it('keeps the native caret and text nodes when the parent echoes a typed space', () => {
    render(<Harness />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    editor.focus();
    const text = editor.querySelectorAll('p')[2]!.firstChild as Text;
    text.appendData(' ');
    select(text, text.length);
    fireEvent.input(editor);
    expect(editor.querySelectorAll('p')[2]!.firstChild).toBe(text);
    expect(window.getSelection()!.anchorNode).toBe(text);
    expect(window.getSelection()!.anchorOffset).toBe(text.length);
    expect(editor.querySelector('img')).toHaveAttribute('src', '/costura.webp');
  });

  it('keeps a newly inserted blank paragraph next to an image after the parent updates', () => {
    render(<Harness />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    const image = editor.querySelector('img')!;
    const blank = document.createElement('p');
    blank.append(document.createElement('br'));
    image.parentElement!.after(blank);
    editor.focus();
    select(blank, 0);
    fireEvent.input(editor);
    expect(editor).toContainElement(blank);
    expect(editor.querySelector('img')).toBe(image);
    expect(window.getSelection()!.anchorNode).toBe(blank);
    expect(window.getSelection()!.anchorOffset).toBe(0);
  });

  it('formats the selected text after a toolbar click moves browser focus', () => {
    render(<Harness />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    const text = editor.querySelector('p')!.firstChild!;
    editor.focus();
    select(text, 0, 5);
    const button = screen.getByRole('button', { name: 'Negrito' });
    fireEvent.pointerDown(button);
    button.focus();
    window.getSelection()!.removeAllRanges();
    let selected = '';
    const command = vi.fn(() => { selected = window.getSelection()!.toString(); return true; });
    const previous = document.execCommand;
    document.execCommand = command;
    try {
      fireEvent.click(button);
      expect(command).toHaveBeenCalledWith('bold', false, undefined);
      expect(selected).toBe('Texto');
    } finally { document.execCommand = previous; }
  });
  it('persists native text alignment on headings rather than losing it during sanitization', () => {
    render(<Harness />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    const heading = editor.querySelector('h3')!;
    editor.focus(); select(heading.firstChild!, 0, 8);
    const button = screen.getByRole('button', { name: 'Centralizar' }); fireEvent.pointerDown(button);
    const previous = document.execCommand;
    document.execCommand = vi.fn(() => { heading.style.textAlign = 'center'; return true; });
    try { fireEvent.click(button); expect(heading).toHaveAttribute('align', 'center'); expect(heading.style.textAlign).toBe(''); }
    finally { document.execCommand = previous; }
  });
  it.each([['h1', 'Título 1'], ['h2', 'Título 2'], ['h3', 'Título 3']])('formats a selected later paragraph as %s while preserving its text and neighbors', (tag, label) => {
    render(<Harness />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    const paragraph = editor.querySelectorAll('p')[2]!;
    editor.focus(); select(paragraph.firstChild!, 0, 5);
    const menu = screen.getByRole('combobox', { name: 'Estilo do parágrafo' });
    fireEvent.pointerDown(menu); menu.focus(); window.getSelection()!.removeAllRanges();
    const previous = document.execCommand;
    const command = vi.fn(() => {
      const selection = window.getSelection()!;
      expect(selection.toString()).toBe('Texto');
      const heading = document.createElement(tag!);
      heading.append(...paragraph.childNodes);
      paragraph.replaceWith(heading);
      select(heading.firstChild!, 0, 5);
      return true;
    });
    document.execCommand = command;
    try {
      expect(screen.getByRole('option', { name: label! })).toHaveValue(tag);
      fireEvent.change(menu, { target: { value: tag } });
      expect(command).toHaveBeenCalledWith('formatBlock', false, tag);
      expect(editor.querySelector(`${tag}[data-rich-heading="true"]`)).toHaveTextContent('Texto depois da imagem');
      expect(editor.querySelector('h3')).toHaveTextContent('Pequenos consertos');
      expect(editor.querySelector('img')).toHaveAttribute('src', '/costura.webp');
      expect(menu).toHaveValue(tag);
    } finally { document.execCommand = previous; }
  });

  it('retains images, blank lines and separate sections when switching HTML modes', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver ou editar HTML' }));
    const html = screen.getByRole('textbox', { name: 'HTML do texto existente de Detalhes do produto' });
    const changed = '<p>Antes</p><p><br></p><p><img src="/nova.webp"></p><p>Depois</p>';
    fireEvent.change(html, { target: { value: changed } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver ou editar HTML' }));
    expect(screen.getByRole('textbox', { name: 'Descrição do produto' }).innerHTML).toBe(changed);
    expect(screen.getByText('Seção separada do texto')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Descrição do produto' }).innerHTML).not.toContain('Seção separada');
  });
  it('can apply the new size to an existing heading of the same level', () => {
    render(<Harness />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    const heading = editor.querySelector('h3')!;
    editor.focus(); select(heading.firstChild!, 0, 8); fireEvent.keyUp(editor);
    const menu = screen.getByRole('combobox', { name: 'Estilo do parágrafo' });
    expect(menu).toHaveValue('');
    const previous = document.execCommand;
    document.execCommand = vi.fn(() => true);
    try {
      fireEvent.change(menu, { target: { value: 'h3' } });
      expect(document.execCommand).toHaveBeenCalledWith('formatBlock', false, 'h3');
      expect(heading).toHaveAttribute('data-rich-heading', 'true');
      expect(menu).toHaveValue('h3');
    } finally { document.execCommand = previous; }
  });

  it('loads an external product value without emitting or retaining the previous text', () => {
    const changed = vi.fn();
    const { rerender } = render(<RichTextEditor value={initial} onChange={changed} />);
    rerender(<RichTextEditor value="<p>Outro produto</p>" onChange={changed} />);
    expect(screen.getByRole('textbox', { name: 'Descrição do produto' }).innerHTML).toBe('<p>Outro produto</p>');
    expect(changed).not.toHaveBeenCalled();
  });
  it.each(['img', 'video', 'iframe'])('deletes only the selected %s and retains surrounding content', tag => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const media = `<${tag} src="/fixture">${tag === 'img' ? '' : `</${tag}>`}`;
    const changed = vi.fn();
    render(<RichTextEditor value={`<p>Antes</p>${media}<p>Depois</p><img src="/keep.webp">`} onChange={changed} beforeContent={<div>Seção preservada</div>} />);
    const editor = screen.getByRole('textbox', { name: 'Descrição do produto' });
    fireEvent.pointerDown(editor.querySelector(tag)!);
    const previous = document.execCommand;
    document.execCommand = vi.fn(() => { window.getSelection()!.getRangeAt(0).deleteContents(); return true; });
    try {
      fireEvent.click(screen.getByRole('button', { name: tag === 'img' ? 'Excluir imagem' : 'Excluir vídeo' }));
      expect(document.execCommand).toHaveBeenCalledWith('delete', false);
      expect(editor.textContent).toBe('AntesDepois');
      expect(editor.querySelector('img')).toHaveAttribute('src', '/keep.webp');
      expect(changed).toHaveBeenLastCalledWith('<p>Antes</p><p>Depois</p><img src="/keep.webp">');
      expect(screen.getByText('Seção preservada')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Excluir (imagem|vídeo)/ })).toBeNull();
    } finally { document.execCommand = previous; }
  });
});

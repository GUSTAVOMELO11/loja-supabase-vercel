import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RichTextVideoDialog } from './RichTextVideoDialog';
vi.mock('@/lib/rich-text-video-metadata', () => ({ readVideoDimensions: vi.fn(async () => ({ width: 480, height: 848 })) }));

describe('product video dialog', () => {
  it('inserts a normal YouTube link using the visible form', () => {
    const insert = vi.fn();
    render(<RichTextVideoDialog onClose={vi.fn()} onClosed={vi.fn()} onInsert={insert} />);
    fireEvent.change(screen.getByLabelText('Link do vídeo'), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inserir vídeo' }));
    expect(insert).toHaveBeenCalledWith(expect.stringContaining('youtube-nocookie.com/embed/dQw4w9WgXcQ'));
  });
  it('shows an unsupported-link error and cancels without changing the text', () => {
    const insert = vi.fn(), close = vi.fn();
    render(<RichTextVideoDialog onClose={close} onClosed={vi.fn()} onInsert={insert} />);
    fireEvent.change(screen.getByLabelText('Link do vídeo'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inserir vídeo' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(close).toHaveBeenCalledOnce();
  });
  it('uses the existing upload callback for a selected file and inserts its returned URL', async () => {
    const insert = vi.fn();
    const upload = vi.fn(async (_file: File, apply: (url: string) => void) => { apply('/api/public/media/uploads/12345678-1234-4234-8234-123456789abc.mp4'); });
    render(<RichTextVideoDialog upload={upload} onClose={vi.fn()} onClosed={vi.fn()} onInsert={insert} />);
    const file = new File(['video fixture'], 'costura.mp4', { type: 'video/mp4' });
    const input = screen.getByLabelText(/Enviar vídeo do dispositivo/);
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(insert).toHaveBeenCalledWith(expect.stringContaining('<video src="/api/public/media/uploads/12345678-1234-4234-8234-123456789abc.mp4"')));
    expect(insert).toHaveBeenCalledWith(expect.stringContaining('aspect-ratio: 480 / 848;'));
    expect(upload).toHaveBeenCalledWith(file, expect.any(Function));
  });
  it('reads the dimensions of a direct video link before inserting it', async () => {
    const insert = vi.fn();
    render(<RichTextVideoDialog onClose={vi.fn()} onClosed={vi.fn()} onInsert={insert} />);
    fireEvent.change(screen.getByLabelText('Link do vídeo'), { target: { value: 'https://example.com/video.mp4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inserir vídeo' }));
    await waitFor(() => expect(insert).toHaveBeenCalledWith(expect.stringContaining('aspect-ratio: 480 / 848;')));
  });
});

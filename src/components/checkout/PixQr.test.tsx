import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ load: vi.fn(), render: vi.fn() }));
vi.mock('@/lib/pix-qr-loader', () => ({ preloadPixQr: mocks.load }));
import { PixQr } from './PixQr';
beforeEach(() => { vi.clearAllMocks(); mocks.load.mockResolvedValue({ toDataURL: mocks.render }); mocks.render.mockResolvedValue('data:image/png;base64,fixture-current'); });
describe('Pix QR after preloading', () => {
  it('renders the exact complete copyable payload with the existing QR options', async () => {
    render(<PixQr code=" 000201fixture-full-payload " />); await screen.findByAltText('QR Code do PIX'); expect(mocks.render).toHaveBeenCalledWith('000201fixture-full-payload', { margin: 1, width: 320, errorCorrectionLevel: 'M' }); expect(screen.getByAltText('QR Code do PIX')).toHaveAttribute('src','data:image/png;base64,fixture-current');
  });
  it('a late QR from an earlier charge never overwrites the current one', async () => {
    let old!: (url: string) => void; mocks.render.mockReturnValueOnce(new Promise<string>(resolve => { old = resolve; })).mockResolvedValueOnce('data:image/png;base64,new-code');
    const view=render(<PixQr code="old-payload"/>); await waitFor(()=>expect(mocks.render).toHaveBeenCalledOnce()); view.rerender(<PixQr code="new-payload"/>); await screen.findByAltText('QR Code do PIX'); await act(async()=>{old('data:image/png;base64,old-code');}); expect(screen.getByAltText('QR Code do PIX')).toHaveAttribute('src','data:image/png;base64,new-code');
  });
  it('keeps the existing image fallback when the library cannot load', async () => {
    mocks.load.mockRejectedValue(new Error('fixture-offline')); render(<PixQr code="actual-code" fallback="data:image/png;base64,gateway-image"/>); expect(await screen.findByAltText('QR Code do PIX')).toHaveAttribute('src','data:image/png;base64,gateway-image');
  });
});

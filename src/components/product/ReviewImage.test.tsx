import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReviewImage } from './ReviewImage';
afterEach(()=>vi.unstubAllGlobals());
describe('review photo network deferral',()=>{
 it('does not expose image URLs before intersection; then enables responsive thumbnails',()=>{
  let notify: IntersectionObserverCallback=()=>{};const disconnect=vi.fn();
  vi.stubGlobal('IntersectionObserver',class{constructor(cb:IntersectionObserverCallback){notify=cb}observe(){}disconnect=disconnect});
  render(<ReviewImage url="/api/public/media/12345678-abcd-1234-1234-123456789abc.webp" alt="Foto de cliente" sizes="72px" width={72} height={72}/>);
  const image=screen.getByAltText('Foto de cliente');expect(image).not.toHaveAttribute('src');expect(image).not.toHaveAttribute('srcset');
  act(()=>notify([{isIntersecting:true}] as IntersectionObserverEntry[],{} as IntersectionObserver));
  expect(image.getAttribute('src')).toContain('?w=240');expect(image.getAttribute('srcset')).toContain('480w');expect(disconnect).toHaveBeenCalled();expect(image).toHaveAttribute('decoding','async');
 });
 it('falls back to usable images when IntersectionObserver is unavailable',()=>{
  vi.stubGlobal('IntersectionObserver',undefined);render(<ReviewImage url="https://example.com/foto.jpg" alt="Foto"/>);expect(screen.getByAltText('Foto')).toHaveAttribute('src','https://example.com/foto.jpg');
 });
});

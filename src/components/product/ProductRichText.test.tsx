import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { ProductRichText } from './ProductRichText';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it('starts only visible videos muted, pauses offscreen and leaves offscreen files unloaded', () => {
  let callback: IntersectionObserverCallback;
  const observe = vi.fn(), disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class { constructor(fn: IntersectionObserverCallback) { callback = fn; } observe = observe; disconnect = disconnect; });
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const { container, unmount } = render(<ProductRichText html='<p>Texto</p><video src="/video.mp4" controls preload="none"></video>' />);
  const video = container.querySelector('video')!;
  expect(observe).toHaveBeenCalledWith(video); expect(play).not.toHaveBeenCalled(); expect(video.preload).toBe('none');
  act(() => callback!([{ target: video, isIntersecting: true, intersectionRatio: .8 } as unknown as IntersectionObserverEntry], {} as IntersectionObserver));
  expect(play).toHaveBeenCalledOnce(); expect(video.muted).toBe(true); expect(video.playsInline).toBe(true);
  act(() => callback!([{ target: video, isIntersecting: false, intersectionRatio: 0 } as unknown as IntersectionObserverEntry], {} as IntersectionObserver));
  expect(pause).toHaveBeenCalled(); unmount(); expect(disconnect).toHaveBeenCalledOnce();
});
it('creates no observer for ordinary descriptions and preserves sanitized text', () => {
  const observer = vi.fn(); vi.stubGlobal('IntersectionObserver', observer);
  const { container } = render(<ProductRichText html='<h2 align="center">Título</h2><p>Texto</p><script>alert(1)</script>' />);
  expect(container.querySelector('h2')).toHaveAttribute('align', 'center');
  expect(container.querySelector('script')).toBeNull(); expect(observer).not.toHaveBeenCalled();
});
it('keeps the observed video when its parent renders again with the same saved HTML', () => {
  const observe = vi.fn();
  vi.stubGlobal('IntersectionObserver', class { observe = observe; disconnect = vi.fn(); });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const html = '<video src="/video.mp4" controls preload="none"></video>';
  const { container, rerender } = render(<ProductRichText html={html} className="first" />);
  const video = container.querySelector('video')!;
  expect(video.muted).toBe(true);
  rerender(<ProductRichText html={html} className="updated" />);
  expect(container.querySelector('video')).toBe(video);
  expect(container.querySelector('video')!.muted).toBe(true);
  expect(observe).toHaveBeenCalledOnce();
  rerender(<ProductRichText html='<video src="/updated.mp4" controls></video>' />);
  const updatedVideo = container.querySelector('video')!;
  expect(updatedVideo).not.toBe(video);
  expect(updatedVideo.muted).toBe(true);
  expect(observe).toHaveBeenLastCalledWith(updatedVideo);
});

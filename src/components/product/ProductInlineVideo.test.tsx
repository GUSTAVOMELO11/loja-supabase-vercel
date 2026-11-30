import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductInlineVideo, videoPoster } from './ProductInlineVideo';

const observers: { callback: IntersectionObserverCallback; options: IntersectionObserverInit | undefined; observe: ReturnType<typeof vi.fn> }[] = [];
const play = vi.fn(), pause = vi.fn();
beforeEach(() => {
  observers.length = 0;
  vi.stubGlobal('IntersectionObserver', class {
    observe = vi.fn(); disconnect = vi.fn(); unobserve = vi.fn();
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) { observers.push({ callback, options, observe: this.observe }); }
  });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    play(); Object.defineProperty(this, 'paused', { configurable: true, value: false });
    this.dispatchEvent(new Event('play')); return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    pause();
    if (!this.paused) { Object.defineProperty(this, 'paused', { configurable: true, value: true }); this.dispatchEvent(new Event('pause')); }
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); play.mockClear(); pause.mockClear(); });
const props = { item: { id: 'demo', url: '/demo.mp4', thumb: '/wrong-thumbnail.mp4', video_playback: { muted: true, start: 6, rate: 2 } }, radius: 20, accent: '#e32636', autoplay: true, loop: true, controls: false };
function intersect(margin: string | undefined, shown: boolean) {
  const observer = observers.find(o => o.options?.rootMargin === margin)!;
  act(() => observer.callback([{ isIntersecting: shown, intersectionRatio: shown ? 1 : 0 } as IntersectionObserverEntry], {} as IntersectionObserver));
}
function metadata(video: HTMLVideoElement) {
  Object.defineProperties(video, { readyState: { configurable: true, value: 1 }, duration: { configurable: true, value: 60 } });
  fireEvent.loadedMetadata(video);
}

describe('scrolling product demonstrations', () => {
  it('warms the carousel before it enters the screen, starts silently when visible and resumes without resetting its excerpt', () => {
    const { container } = render(<section data-custom-section="demo"><ProductInlineVideo {...props} /></section>);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(observers.find(o => o.options?.rootMargin === '800px')?.observe).toHaveBeenCalledWith(container.querySelector('section'));
    intersect('800px', true);
    const video = container.querySelector('video')!;
    expect(video.preload).toBe('metadata');
    metadata(video);
    expect(video.currentTime).toBe(6);
    expect(video.playbackRate).toBe(2);
    expect(play).not.toHaveBeenCalled();
    intersect(undefined, true);
    expect(play).toHaveBeenCalled();
    expect(video.preload).toBe('auto');
    expect(video.muted).toBe(true);
    video.currentTime = 15;
    intersect(undefined, false);
    expect(video.paused).toBe(true);
    const calls = play.mock.calls.length;
    intersect(undefined, true);
    expect(play.mock.calls.length).toBeGreaterThan(calls);
    expect(video.currentTime).toBe(15);
    expect(video.playbackRate).toBe(2);
  });

  it('respects a customer pause when scrolling away and back', () => {
    const { container, getByRole } = render(<ProductInlineVideo {...props} />);
    intersect('800px', true); intersect(undefined, true);
    const video = container.querySelector('video')!;
    metadata(video);
    fireEvent.click(getByRole('button', { name: 'Pausar vídeo' }));
    expect(video.paused).toBe(true);
    const calls = play.mock.calls.length;
    intersect(undefined, false); intersect(undefined, true);
    expect(play).toHaveBeenCalledTimes(calls);
    fireEvent.click(getByRole('button', { name: 'Reproduzir vídeo' }));
    expect(video.paused).toBe(false);
  });

  it('keeps manual videos click-to-play and falls back to the source frame when an image fails', () => {
    const { container, getByRole } = render(<ProductInlineVideo {...props} autoplay={false} item={{ ...props.item, thumb: '/missing.jpg' }} />);
    intersect('200px', true);
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('video')?.src).toContain('#t=6');
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(getByRole('button', { name: 'Reproduzir vídeo' }));
    const video = container.querySelector('video')!;
    metadata(video);
    expect(play).toHaveBeenCalled();
    expect(video.currentTime).toBe(6);
  });

  it('rejects video thumbnails but keeps image and automatic streaming posters', () => {
    expect(videoPoster('/clip.MP4?token=example', '/demo.mp4')).toBeUndefined();
    expect(videoPoster('/clip.webm#t=1', '/demo.mp4')).toBeUndefined();
    expect(videoPoster('/cover.webp', '/demo.mp4')).toBe('/cover.webp');
    expect(videoPoster('', 'https://b-vz-example.tv.pandavideo.com.br/id/playlist.m3u8')).toContain('thumbnail.jpg');
  });
});

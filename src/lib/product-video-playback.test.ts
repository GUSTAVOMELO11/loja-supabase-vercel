import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindVideoPlayback, videoClipBounds, videoPlaybackSchema } from './product-video-playback';
import { productCustomPageSchema } from './product-custom-page';

afterEach(() => vi.useRealTimers());

describe('product video settings', () => {
  it('preserves uploaded URLs and independent per-video settings through saving', () => {
    const page = { mode: 'custom', sections: [{ id: 'demo', type: 'videos', anchor: 'description_start', items: [
      { id: 'one', url: '/api/public/media/demo.mp4', video_playback: { muted: true, start: 10, end: 50, rate: 2 } },
      { id: 'two', url: 'https://example.com/playlist.m3u8' },
    ] }] };
    const saved = productCustomPageSchema.parse(JSON.parse(JSON.stringify(page)));
    expect(saved.sections[0]?.items).toEqual(page.sections[0]?.items);
    expect(videoClipBounds(saved.sections[0]?.items?.[0]?.video_playback).seconds).toBe(20);
    expect(saved.sections[0]?.items?.[1]).not.toHaveProperty('video_playback');
  });

  it.each([
    { start: -1 }, { end: -1 }, { start: 15, end: 15 }, { start: 15, end: 10 },
    { end: 0 }, { start: Infinity }, { rate: NaN }, { rate: 0 }, { rate: 5 }, { start: 86_401 },
  ])('rejects invalid ranges and unsupported speeds: %j', settings => {
    expect(videoPlaybackSchema.safeParse(settings).success).toBe(false);
  });

  it('supports an open-ended excerpt and clamps the selected end to the actual duration', () => {
    expect(videoClipBounds({ start: 10, rate: 2 }, 50)).toEqual({ start: 10, end: 50, rate: 2, seconds: 20 });
    expect(videoClipBounds({ start: 10, end: 100, rate: 2 }, 50).seconds).toBe(20);
    expect(videoClipBounds({ start: 10, rate: 2 }).seconds).toBeNull();
  });
});

function media() {
  const video = document.createElement('video');
  let paused = true;
  Object.defineProperties(video, {
    duration: { configurable: true, value: 80 },
    readyState: { configurable: true, value: 1 },
    paused: { configurable: true, get: () => paused },
    ended: { configurable: true, value: false },
  });
  video.play = vi.fn(async () => { paused = false; video.dispatchEvent(new Event('play')); });
  video.pause = vi.fn(() => { paused = true; video.dispatchEvent(new Event('pause')); });
  return video;
}

describe('selected video excerpt', () => {
  it('waits for metadata, then starts at the selected time, speed and silent state', () => {
    const video = media();
    Object.defineProperty(video, 'readyState', { configurable: true, value: 0 });
    const cleanup = bindVideoPlayback(video, { muted: true, start: 10, end: 50, rate: 2 }, { loop: false, autoPlay: true, muted: false });
    expect(video.play).not.toHaveBeenCalled();
    Object.defineProperty(video, 'readyState', { configurable: true, value: 1 });
    video.dispatchEvent(new Event('loadedmetadata'));
    expect(video.currentTime).toBe(10);
    expect(video.playbackRate).toBe(2);
    expect(video.muted).toBe(true);
    expect(video.play).toHaveBeenCalledOnce();
    video.muted = false;
    video.dispatchEvent(new Event('volumechange'));
    expect(video.muted).toBe(true);
    cleanup();
  });

  it('stops at the selected end, and a new play restarts that same excerpt', async () => {
    const video = media();
    const cleanup = bindVideoPlayback(video, { start: 10, end: 30, rate: 2 }, { loop: false, autoPlay: false, muted: true });
    await video.play();
    video.currentTime = 30.1;
    video.dispatchEvent(new Event('timeupdate'));
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBe(30);
    await video.play();
    expect(video.currentTime).toBe(10);
    cleanup();
  });

  it('loops to the selected start and clamps attempts to seek outside the excerpt', async () => {
    const video = media();
    const cleanup = bindVideoPlayback(video, { start: 10, end: 30 }, { loop: true, autoPlay: false, muted: true });
    video.currentTime = 0;
    video.dispatchEvent(new Event('seeking'));
    expect(video.currentTime).toBe(10);
    video.currentTime = 60;
    video.dispatchEvent(new Event('seeking'));
    expect(video.currentTime).toBe(30);
    await video.play();
    video.currentTime = 30;
    video.dispatchEvent(new Event('timeupdate'));
    expect(video.currentTime).toBe(10);
    expect(video.paused).toBe(false);
    cleanup();
  });

  it('reapplies the selected excerpt when HLS metadata loads again after a source fallback', () => {
    const video = media();
    const cleanup = bindVideoPlayback(video, { muted: true, start: 10, end: 30, rate: 2 }, { loop: false, autoPlay: false, muted: false });
    video.currentTime = 0;
    video.playbackRate = 1;
    video.dispatchEvent(new Event('loadedmetadata'));
    expect(video.currentTime).toBe(10);
    expect(video.playbackRate).toBe(2);
    cleanup();
  });

  it('cancels its end timer and listeners when the source or configuration changes', async () => {
    vi.useFakeTimers();
    const video = media();
    const cleanup = bindVideoPlayback(video, { start: 10, end: 30 }, { loop: false, autoPlay: false, muted: false });
    await video.play();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
    video.currentTime = 50;
    video.dispatchEvent(new Event('timeupdate'));
    expect(video.pause).not.toHaveBeenCalled();
  });
});

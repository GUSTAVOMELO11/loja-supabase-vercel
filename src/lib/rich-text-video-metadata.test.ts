import { afterEach, expect, it, vi } from 'vitest';
import { readVideoDimensions } from './rich-text-video-metadata';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
it('reads a local file without playback and releases its object URL', async () => {
  const video = document.createElement('video');
  Object.defineProperties(video, { videoWidth: { value: 480 }, videoHeight: { value: 848 } });
  vi.spyOn(document, 'createElement').mockReturnValueOnce(video);
  vi.spyOn(video, 'load').mockImplementation(() => {});
  const play = vi.spyOn(video, 'play');
  const revoke = vi.fn();
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:fixture'), revokeObjectURL: revoke });
  const dimensions = readVideoDimensions(new File(['fixture'], 'video.mp4'));
  video.dispatchEvent(new Event('loadedmetadata'));
  expect(await dimensions).toEqual({ width: 480, height: 848 });
  expect(revoke).toHaveBeenCalledWith('blob:fixture');
  expect(play).not.toHaveBeenCalled(); expect(video.hasAttribute('src')).toBe(false);
});
it('bounds metadata waiting and returns gracefully when a remote file is unavailable', async () => {
  vi.useFakeTimers();
  const video = document.createElement('video');
  vi.spyOn(document, 'createElement').mockReturnValueOnce(video);
  vi.spyOn(video, 'load').mockImplementation(() => {});
  const dimensions = readVideoDimensions('https://example.com/video.mp4');
  await vi.advanceTimersByTimeAsync(5000);
  expect(await dimensions).toBeUndefined(); expect(video.hasAttribute('src')).toBe(false);
});

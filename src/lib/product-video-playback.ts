import { z } from 'zod';

export const MAX_VIDEO_SECONDS = 86_400;
export const videoPlaybackSchema = z.object({
  muted: z.boolean().optional(),
  rate: z.number().min(0.25).max(4).optional(),
  start: z.number().min(0).max(MAX_VIDEO_SECONDS).optional(),
  end: z.number().min(0).max(MAX_VIDEO_SECONDS).optional(),
}).superRefine((value, ctx) => {
  if (value.end !== undefined && value.end <= (value.start ?? 0)) {
    ctx.addIssue({ code: 'custom', path: ['end'], message: 'O fim deve ser maior que o início do trecho.' });
  }
});
export type VideoPlayback = z.infer<typeof videoPlaybackSchema>;

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
export function videoClipBounds(value: VideoPlayback | undefined, duration?: number) {
  const sourceEnd = finite(duration) && duration > 0 ? duration : undefined;
  const requestedStart = finite(value?.start) ? Math.max(0, value.start) : 0;
  const start = sourceEnd === undefined ? requestedStart : Math.min(requestedStart, Math.max(0, sourceEnd - 0.05));
  const requestedEnd = finite(value?.end) && value.end > start ? value.end : undefined;
  const end = sourceEnd === undefined ? requestedEnd : Math.min(requestedEnd ?? sourceEnd, sourceEnd);
  const rate = finite(value?.rate) ? Math.max(0.25, Math.min(4, value.rate)) : 1;
  return { start, end, rate, seconds: end === undefined ? null : Math.max(0, end - start) / rate };
}

const secondsFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
export const formatVideoSeconds = (seconds: number) => `${secondsFormatter.format(seconds)} s`;

/** Applies a viewing excerpt; the source file and the original upload are never changed. */
export function bindVideoPlayback(video: HTMLVideoElement, value: VideoPlayback, options: { loop: boolean; autoPlay: boolean; muted: boolean; canPlay?: () => boolean }) {
  let disposed = false, resetting = false, finished = false, pendingPlay = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const bounds = () => videoClipBounds(value, video.duration);
  const clearTimer = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const seek = (time: number) => {
    if (video.readyState < 1 || Math.abs(video.currentTime - time) < 0.01) return false;
    try { video.currentTime = time; return true; } catch { return false; }
  };
  const play = () => {
    if (disposed || options.canPlay?.() === false) return;
    void video.play().catch(() => {
      // Browsers may reject an automatic audible start. A user can enable sound
      // later unless the merchant explicitly selected a silent demonstration.
      if (disposed || video.muted || options.canPlay?.() === false) return;
      video.muted = true;
      void video.play().catch(() => undefined);
    });
  };
  const finish = () => {
    if (disposed || resetting || finished) return;
    clearTimer();
    const { start, end } = bounds();
    if (options.loop) {
      resetting = true;
      pendingPlay = !video.paused || video.ended;
      seek(start);
      if (!video.seeking) onSeeked();
    } else {
      finished = true;
      video.pause();
      if (end !== undefined && video.currentTime > end) seek(end);
    }
  };
  const schedule = () => {
    clearTimer();
    const { end } = bounds();
    if (disposed || resetting || finished || video.paused || end === undefined) return;
    const remaining = end - video.currentTime;
    if (remaining <= 0.02) { finish(); return; }
    timer = setTimeout(schedule, Math.max(20, remaining / Math.max(0.25, video.playbackRate) * 1000));
  };
  const initialize = () => {
    if (disposed || video.readyState < 1) return;
    clearTimer(); resetting = false; finished = false;
    video.muted = value.muted === true || options.muted;
    video.defaultPlaybackRate = bounds().rate;
    video.playbackRate = bounds().rate;
    pendingPlay = options.autoPlay && options.canPlay?.() !== false;
    seek(bounds().start);
    if (!video.seeking) onSeeked();
  };
  function onSeeked() {
    if (disposed) return;
    resetting = false;
    if (pendingPlay) { pendingPlay = false; play(); }
    schedule();
  }
  const onPlay = () => {
    finished = false;
    const { start, end } = bounds();
    if (video.currentTime < start || (end !== undefined && video.currentTime >= end - 0.02)) seek(start);
    schedule();
  };
  const onTime = () => {
    if (disposed || resetting || video.readyState < 1) return;
    const { start, end } = bounds();
    if (video.currentTime < start - 0.02) seek(start);
    else if (end !== undefined && video.currentTime >= end) finish();
    else schedule();
  };
  const onSeeking = () => {
    clearTimer();
    if (resetting) return;
    const { start, end } = bounds();
    if (video.currentTime < start - 0.02) seek(start);
    else if (end !== undefined && video.currentTime > end + 0.02) seek(end);
  };
  const onVolume = () => { if (value.muted === true && !video.muted) video.muted = true; };
  const onPause = () => { pendingPlay = false; clearTimer(); };
  const onCanPlay = () => { if (pendingPlay && !video.seeking) onSeeked(); else schedule(); };
  const events: Array<[keyof HTMLMediaElementEventMap, EventListener]> = [
    ['loadedmetadata', initialize], ['durationchange', onTime], ['play', onPlay],
    ['timeupdate', onTime], ['seeking', onSeeking], ['seeked', onSeeked],
    ['ratechange', schedule], ['pause', onPause], ['waiting', clearTimer],
    ['canplay', onCanPlay], ['ended', finish], ['volumechange', onVolume],
  ];
  for (const [event, handler] of events) video.addEventListener(event, handler);
  initialize();
  return () => {
    disposed = true; clearTimer();
    for (const [event, handler] of events) video.removeEventListener(event, handler);
  };
}

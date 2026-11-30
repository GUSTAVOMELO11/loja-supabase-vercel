import { forwardRef, useEffect, useImperativeHandle, useRef, type VideoHTMLAttributes } from 'react';
import { StreamVideo } from './StreamVideo';
import { bindVideoPlayback, type VideoPlayback } from '@/lib/product-video-playback';

type Props = Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src'> & { src: string; playback?: VideoPlayback | undefined; active?: boolean | undefined };

/** Product-specific playback settings, shared by the editor preview and storefront. */
export const ProductDemoVideo = forwardRef<HTMLVideoElement, Props>(function ProductDemoVideo({ src, playback, autoPlay, loop, muted, active, ...rest }, outer) {
  const ref = useRef<HTMLVideoElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  useImperativeHandle(outer, () => ref.current as HTMLVideoElement);
  const enabled = playback !== undefined;
  const { muted: silent, rate, start, end } = playback ?? {};
  useEffect(() => {
    if (!enabled || !ref.current) return;
    return bindVideoPlayback(ref.current, { muted: silent, rate, start, end }, { loop: !!loop, autoPlay: !!autoPlay, muted: !!muted, canPlay: () => activeRef.current !== false });
  }, [src, enabled, silent, rate, start, end, autoPlay, loop, muted]);
  useEffect(() => {
    const video = ref.current;
    if (!video || active === undefined) return;
    if (!active) { video.pause(); return; }
    if (!autoPlay) return;
    // Visibility changes resume the existing excerpt rather than seeking back
    // to its start. Metadata initialization above still owns the clip bounds.
    const play = () => {
      if (activeRef.current !== true) return;
      video.muted = true;
      void video.play().catch(() => undefined);
    };
    if (video.readyState >= 1) play();
    video.addEventListener('loadedmetadata', play);
    return () => video.removeEventListener('loadedmetadata', play);
  }, [src, active, autoPlay]);
  return <StreamVideo {...rest} ref={ref} src={src} data-demo-video={enabled ? '' : undefined}
    autoPlay={enabled || active !== undefined ? false : autoPlay} loop={enabled ? false : loop} muted={silent === true || muted} />;
});

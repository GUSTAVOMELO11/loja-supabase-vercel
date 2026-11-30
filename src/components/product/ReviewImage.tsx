import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { imageSrcSet, sizedImage } from '@/lib/media-url';

/** Review galleries may contain hundreds of photos. Do not assign URLs until near the viewport. */
export function ReviewImage({ url, sizes = '160px', widthHint = 240, ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> & { url: string; widthHint?: number; }) {
  const ref = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const image = ref.current;
    if (!image || ready) return;
    if (typeof IntersectionObserver === 'undefined') { setReady(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setReady(true); observer.disconnect(); }
    }, { rootMargin: '160px' });
    observer.observe(image);
    return () => observer.disconnect();
  }, [ready]);
  return <img {...props} ref={ref} src={ready ? sizedImage(url, widthHint) : undefined} srcSet={ready ? imageSrcSet(url) : undefined} sizes={sizes} loading="lazy" decoding="async" fetchPriority="low" />;
}

import { useEffect, useRef, useState } from 'react';

/** Keep the server-rendered text still until its real, font-complete width is known. */
export function useTickerWidth(contentKey: string) {
  const group = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = group.current;
    if (!element) { setWidth(0); return; }
    let disposed = false;
    let observer: ResizeObserver | undefined;
    const measure = () => { if (!disposed) setWidth(element.getBoundingClientRect().width); };
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (disposed) return;
      measure();
      observer = new ResizeObserver(measure);
      observer.observe(element);
    });
    return () => { disposed = true; observer?.disconnect(); };
  }, [contentKey]);
  return { group, width };
}

export type VideoDimensions = { width: number; height: number };

/** Read dimensions only while editing, never from the public initial render. */
export function readVideoDimensions(source: File | string): Promise<VideoDimensions | undefined> {
  return new Promise(resolve => {
    const video = document.createElement('video');
    const local = typeof source !== 'string';
    const url = local ? URL.createObjectURL(source) : source;
    let settled = false;
    const finish = (dimensions?: VideoDimensions) => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      video.onloadedmetadata = null; video.onerror = null;
      video.removeAttribute('src'); video.load();
      if (local) URL.revokeObjectURL(url);
      resolve(dimensions);
    };
    const timer = setTimeout(() => finish(), 5000);
    video.preload = 'metadata'; video.muted = true;
    video.onloadedmetadata = () => finish(video.videoWidth && video.videoHeight ? { width: video.videoWidth, height: video.videoHeight } : undefined);
    video.onerror = () => finish();
    video.src = url;
  });
}

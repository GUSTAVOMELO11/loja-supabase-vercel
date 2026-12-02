/** HTML supported by the existing product description renderer and sanitizer. */
export function richTextVideoHtml(input: string, dimensions?: { width: number; height: number }): string | null {
  const value = input.trim();
  // finalizeMediaUpload returns a same-origin media path, not an absolute URL.
  if (/^\/api\/public\/media\/uploads\/[a-f0-9-]+\.(mp4|webm|mov)$/i.test(value)) {
    return fileVideoHtml(value, dimensions);
  }
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);
  let embed: string | undefined;
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be', 'www.youtu.be'].includes(host)) {
    const id = host.endsWith('youtu.be') ? parts[0] : parts[0] === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(parts[0] ?? '') ? parts[1] : null;
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    embed = `https://www.youtube-nocookie.com/embed/${id}`;
  } else if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    const id = parts[0] === 'video' ? parts[1] : parts[0];
    if (!id || !/^\d+$/.test(id)) return null;
    embed = `https://player.vimeo.com/video/${id}`;
    const hash = url.searchParams.get('h') ?? (parts[0] === 'video' ? undefined : parts[1]);
    if (hash && /^[a-z0-9]+$/i.test(hash)) embed += `?h=${hash}`;
  } else if (/\.(mp4|webm|mov)$/i.test(url.pathname)) {
    return fileVideoHtml(url.href, dimensions);
  } else return null;
  return `<iframe src="${embed}" width="560" height="315" loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen title="Vídeo do produto"></iframe><p><br></p>`;
}

function fileVideoHtml(src: string, dimensions?: { width: number; height: number }) {
  const valid = dimensions && [dimensions.width, dimensions.height].every(n => Number.isInteger(n) && n >= 1 && n <= 16384);
  const ratio = valid ? ` style="aspect-ratio: ${dimensions.width} / ${dimensions.height};"` : '';
  return `<video src="${escapeAttribute(src)}" controls playsinline preload="none"${ratio}></video><p><br></p>`;
}

function escapeAttribute(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

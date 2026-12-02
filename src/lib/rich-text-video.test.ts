import { describe, expect, it } from 'vitest';
import { richTextVideoHtml } from './rich-text-video';
import { sanitizeHtml } from './sanitize-html';

describe('videos inserted into product text', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?si=share',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  ])('normalizes a normal YouTube link: %s', url => {
    const html = richTextVideoHtml(url)!;
    expect(html).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(html).toContain('loading="lazy"');
    expect(sanitizeHtml(html)).toBe(html);
    expect(html).not.toContain('autoplay');
  });
  it('keeps Vimeo links and unlisted hashes without creating a spurious hash', () => {
    expect(richTextVideoHtml('https://player.vimeo.com/video/123456789')).toContain('src="https://player.vimeo.com/video/123456789"');
    expect(richTextVideoHtml('https://vimeo.com/123456789/abc123')).toContain('video/123456789?h=abc123');
    expect(richTextVideoHtml('https://player.vimeo.com/video/123456789?h=abc123')).toContain('video/123456789?h=abc123');
  });
  it('uses the native player with preload none for uploaded or linked videos', () => {
    const html = richTextVideoHtml('https://example.com/media/video.mp4')!;
    expect(html).toContain('<video src="https://example.com/media/video.mp4" controls playsinline preload="none">');
    expect(sanitizeHtml(html)).toBe(html);
    expect(richTextVideoHtml('https://example.com/video.webm?token=a&b=c')).toContain('token=a&amp;b=c');
  });
  it.each(['javascript:alert(1)', 'https://youtube.com.evil.test/embed/dQw4w9WgXcQ', 'https://youtube.com/watch?v=bad', 'https://example.com/page', 'https://user:password@example.com/video.mp4', 'http://example.com/video.mp4'])('rejects an unsupported link: %s', url => {
    expect(richTextVideoHtml(url)).toBeNull();
  });
});

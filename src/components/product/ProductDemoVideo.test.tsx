import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductDemoVideo } from './ProductDemoVideo';

describe('legacy video playback', () => {
  it('keeps native autoplay and looping unchanged when no optional playback settings were saved', () => {
    const { container } = render(<ProductDemoVideo src="/video.mp4" autoPlay loop muted controls />);
    const video = container.querySelector('video')!;
    expect(video.autoplay).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.controls).toBe(true);
    expect(video).not.toHaveAttribute('data-demo-video');
  });

  it('delegates starting and looping to the excerpt player only when settings are present', () => {
    const { container } = render(<ProductDemoVideo src="/video.mp4" playback={{ muted: true, start: 10, end: 30 }} autoPlay loop controls />);
    const video = container.querySelector('video')!;
    expect(video.autoplay).toBe(false);
    expect(video.loop).toBe(false);
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('data-demo-video');
  });
});

import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnnouncementTicker } from './AnnouncementTicker';
import { HomeMarquee } from './HomeMarquee';
import { TICKER_DEFAULTS } from '@/lib/announcement-ticker';
import { MARQUEE_LOOK_DEFAULTS } from '@/lib/home-marquee';

const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts');
const header = <AnnouncementTicker config={{ ...TICKER_DEFAULTS, messages: [{ id: 'a', text: 'FRETE GRÁTIS', enabled: true, icon: null }] }} />;
const home = <HomeMarquee bg="#ffffff" text="#111111" home={{ marquee_look: { ...MARQUEE_LOOK_DEFAULTS, items: [{ id: 'a', text: 'FRETE GRÁTIS', enabled: true, icon: null }] } }} />;
afterEach(() => {
  cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts);
  else Reflect.deleteProperty(document, 'fonts');
});

it.each([['header', header, '--tk'], ['home', home, '--hm']] as const)('%s keeps visible text still until fonts and real measurements are ready', async (_name, component, prefix) => {
  let ready!: () => void, width = 3600;
  Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: new Promise<void>(resolve => { ready = resolve; }) } });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width } as DOMRect));
  const updates: Array<() => void> = [], observe = vi.fn(), disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { updates.push(() => callback([], this as unknown as ResizeObserver)); }
    observe = observe; disconnect = disconnect;
  });
  const { container, unmount } = render(component);
  const region = container.querySelector<HTMLElement>('[role="region"]')!;
  const text = region.textContent;
  expect(text).toContain('FRETE GRÁTIS');
  expect(region).not.toHaveAttribute('data-motion-ready');
  expect(observe).not.toHaveBeenCalled();
  await act(async () => { ready(); });
  await waitFor(() => expect(region).toHaveAttribute('data-motion-ready', 'true'));
  expect(parseFloat(region.style.getPropertyValue(`${prefix}-dur-m`))).toBe(80);
  expect(parseFloat(region.style.getPropertyValue(`${prefix}-dur-d`))).toBe(60);
  expect(region.textContent).toBe(text);
  act(() => { width = 4500; updates[0]!(); });
  expect(parseFloat(region.style.getPropertyValue(`${prefix}-dur-m`))).toBe(100);
  unmount(); expect(disconnect).toHaveBeenCalledOnce();
});

it('does not attach a stale observer when navigation finishes before the fonts load', async () => {
  let ready!: () => void;
  Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: new Promise<void>(resolve => { ready = resolve; }) } });
  const observer = vi.fn(); vi.stubGlobal('ResizeObserver', observer);
  const { unmount } = render(header); unmount();
  await act(async () => { ready(); }); expect(observer).not.toHaveBeenCalled();
});

it('includes both message groups in server HTML while leaving their motion unready', () => {
  for (const component of [header, home]) {
    const html = renderToStaticMarkup(component);
    expect(html).toContain('FRETE GRÁTIS');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('data-motion-ready');
  }
});

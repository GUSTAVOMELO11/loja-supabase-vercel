import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoreTypography } from '@/components/sn/StoreTypography';
import { desktopTypography } from './store-desktop-typography';

describe('storefront desktop typography', () => {
  it('uses compact readable storefront text without changing checkout fonts', () => {
    const roles = desktopTypography();
    expect(roles.body.size).toBe(15);
    expect(roles.body.line_height).toBeGreaterThanOrEqual(1.6);
    expect(roles.heading.weight).toBeGreaterThan(roles.body.weight!);
    expect(roles.body.font).toBe('arial');
  });

  it('resolves fonts and weight from each store’s published checkout without leaking between stores', () => {
    const roles = desktopTypography({ style: { shared: { typography: { content: { font: 'inter', size: 18, weight: 500 }, title: { font: 'plus-jakarta-sans', weight: 600 } } } } });
    expect(roles.body).toMatchObject({ font: 'inter', size: 15, weight: 500 });
    expect(roles.heading).toMatchObject({ font: 'plus-jakarta-sans', weight: 600 });
    expect(desktopTypography().body.font).toBe('arial');
  });

  it('does not let legacy saved fonts override the requested checkout standard', () => {
    const html = renderToStaticMarkup(<StoreTypography typography={{ heading: { font: 'plus-jakarta-sans', size: 39, line_height: 1 }, body: { font: 'inter', size: 17 } }} />);
    expect(html).not.toContain('font-size:39px');
    expect(html).not.toContain('line-height:1;');
    expect(html).toContain('line-height:1.35!important');
    expect(html).toContain('font-size:24px!important');
    expect(html).toContain('font-size:20px!important');
    expect(html).toContain('main h1[data-product-title]');
    expect(html).not.toContain('main [data-product-title]');
  });

  it('loads checkout web fonts and places published storefront overrides after desktop defaults', () => {
    const html = renderToStaticMarkup(<StoreTypography checkout={{ style: { shared: { typography: { content: { font: 'montserrat-semibold' } } } } }} typography={{ source: 'custom', body: { font: 'inter', size: 19 } }} />);
    expect(html).toContain('family=Montserrat');
    expect(html).toContain('family=Inter');
    expect(html).toContain('[data-store-typography]{--desktop-font-');
    expect(html).not.toContain('@media(min-width:1024px)');
    expect(html.lastIndexOf('font-size:19px')).toBeGreaterThan(html.indexOf('--desktop-body-size'));
    expect(html).not.toContain('data-nc');
  });
});

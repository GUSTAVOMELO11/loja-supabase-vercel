import type { CSSProperties, ReactNode } from 'react';
import type { StoreSettings } from '@/lib/product-types';
import { findFontFamily, findFontOption } from '@/lib/store-fonts';
import { POLICY_SHADOWS, type PolicyPageConfig } from '@/lib/policy-page';
import { StoreHomeLink } from './StoreBranding';

export function policyModelStyle(c: PolicyPageConfig): CSSProperties {
  const title = findFontFamily(findFontOption(c.title_font).family), body = findFontFamily(findFontOption(c.body_font).family);
  return {
    '--pm-page-bg': c.page_bg, '--pm-card-bg': c.card_bg, '--pm-width': `${c.card_width}px`, '--pm-border': c.border_color,
    '--pm-border-w': `${c.border_width}px`, '--pm-radius': `${c.radius}px`, '--pm-shadow': POLICY_SHADOWS[c.shadow],
    '--pm-pad-m': `${c.padding_mobile}px`, '--pm-pad-d': `${c.padding_desktop}px`, '--pm-mt': `${c.margin_top}px`, '--pm-gap': `${c.footer_gap}px`,
    '--pm-title-m': `${c.title_size_mobile}px`, '--pm-title-d': `${c.title_size_desktop}px`, '--pm-body': `${c.body_size}px`,
    '--pm-title': c.title_color, '--pm-text': c.text_color, '--pm-back': c.back_color, '--pm-store': c.store_color,
    ...(title ? { '--pm-title-font': title.stack } : {}), ...(body ? { '--pm-body-font': body.stack } : {}),
  } as CSSProperties;
}
export function policyModelFonts(c: PolicyPageConfig): string[] {
  return [c.title_font, c.body_font].map(id => findFontFamily(findFontOption(id).family)).filter(Boolean).map(f => `https://fonts.googleapis.com/css2?family=${f!.google}&display=swap`);
}

/** Card branco centralizado da política: Voltar para a loja, nome da loja, título e conteúdo completo. */
export function PolicyModel({ store, config, title, children, preview = false }: { store: StoreSettings; config: PolicyPageConfig; title: string; children: ReactNode; preview?: boolean }) {
  return <section className="policy-model" style={policyModelStyle(config)}>
    {[...new Set(policyModelFonts(config))].map(href => <link key={href} rel="stylesheet" href={href} />)}
    <article className="policy-model-card">
      {preview ? <span className="policy-model-back">{config.back_label || 'Voltar para a loja'}</span> : <StoreHomeLink store={store} className="policy-model-back">{config.back_label || 'Voltar para a loja'}</StoreHomeLink>}
      {config.show_store_name ? <p className="policy-model-store">{store.name}</p> : <div className="h-6" />}
      <h1 className="policy-model-title">{title}</h1>
      <div className="policy-model-body">{children}</div>
    </article>
  </section>;
}

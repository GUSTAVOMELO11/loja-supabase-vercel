import { responsiveImage } from '@/lib/media-url';
import type { CSSProperties } from 'react';
import { ArrowRight, FileText, Mail, MapPin, Phone, Store, Truck } from 'lucide-react';
import { WhatsAppIcon } from '@/components/store/WhatsAppIcon';
import type { StoreSettings } from '@/lib/product-types';
import { PolicyLink } from '@/components/store/PolicyLink';
import { findFontFamily, findFontOption } from '@/lib/store-fonts';
import { companyAddress, companyValue, footerBackground, footerLinkHref, footerPhoneHref, footerTrackingHref, resolveFooterTracking, visibleImages, visibleTabs, type StoreFooterConfig } from '@/lib/store-footer';

/** Rodapé modelo "referência": preto, colunas no computador e blocos empilhados no celular. Só exibe dados reais. */
export function ReferenceFooter({ store, footer }: { store: StoreSettings; footer: StoreFooterConfig }) {
  const { appearance: a, logo, slogan, tabs, payments, trust, company, dividers } = footer;
  const contact = footer.contact!, legal = footer.legal!, text = footer.text!;
  const f = company.fields;
  const email = contact.show_email ? companyValue(f, 'email') || store.support_email || '' : '';
  const phone = contact.show_phone !== false ? companyValue(f, 'phone') : '';
  const whatsapp = contact.show_whatsapp !== false ? companyValue(f, 'whatsapp') : '';
  const phoneHref = footerPhoneHref(phone, 'phone'), whatsappHref = footerPhoneHref(whatsapp, 'whatsapp');
  const address = companyAddress(f);
  const tradeName = companyValue(f, 'trade_name') || store.name;
  const legalName = companyValue(f, 'legal_name');
  const cnpj = companyValue(f, 'cnpj');
  const tracking = resolveFooterTracking(footer, store.id, store.checkout?.primary_color || '#e32636');
  const trackingHref = footerTrackingHref(store);
  const trackingCard = tracking.mode === 'card';
  const tabItems = visibleTabs(tabs.items);
  const paymentItems = payments.enabled ? visibleImages(payments.items) : [];
  const trustItems = trust.enabled ? visibleImages(trust.items) : [];
  const family = findFontFamily(findFontOption(text.font).family);
  const showIdentity = legal.enabled && legal.show_identity && (legalName || cnpj);
  const showLegalAddress = legal.enabled && legal.show_address && (address || legal.extra_text.trim());
  const style = {
    '--rf-bg': footerBackground(a), '--rf-title': a.title_color, '--rf-text': a.text_color, '--rf-link': a.link_color,
    '--rf-divider': a.divider_color, '--rf-divider-w': dividers.enabled ? `${dividers.thickness}px` : '0px', '--rf-px': `${a.padding_x}px`,
    '--rf-pt': `${a.padding_top}px`, '--rf-pb': `${a.padding_bottom}px`, '--rf-gap': `${a.section_gap}px`, '--rf-logo-m': `${logo.width_mobile}px`,
    '--rf-logo-d': `${logo.width_desktop}px`, '--rf-title-size': `${text.title_size}px`, '--rf-title-weight': text.title_weight,
    '--rf-link-size': `${text.link_size}px`, '--rf-body-size': `${text.body_size}px`, '--rf-link-gap': `${text.link_gap}px`,
    '--rf-contact-icon': contact.icon_color, '--rf-legal-icon': legal.icon_color, '--rf-box': legal.box_color,
    '--rf-company-size': `${company.size}px`, ...(family ? { fontFamily: family.stack } : {}),
  } as CSSProperties;
  return <footer className="reference-footer" style={{ ...style, fontSize: text.body_size, letterSpacing: 'normal' }} data-editor-section="footer">
    {family && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${family.google}&display=swap`} />}
    <div className="reference-footer-inner">
      <div className="reference-footer-grid">
        <div className="reference-footer-brand">
          {logo.enabled && (logo.url ? <img {...responsiveImage(logo.url, `(min-width: 768px) ${logo.width_desktop}px, ${logo.width_mobile}px`)} alt={store.name} loading="lazy" className={`reference-footer-logo ${logo.invert ? 'brightness-0 invert' : ''}`} /> : <p className="reference-footer-name">{store.name}</p>)}
          {slogan.enabled && slogan.text.trim() && <p className="reference-footer-slogan" style={{ color: slogan.color, fontSize: slogan.size }}>{slogan.text}</p>}
          {contact.enabled && (email || phone || whatsapp || (contact.show_address && address)) && <ul className="reference-footer-contact">
            {email && <li><Mail size={15} aria-hidden /><a href={`mailto:${email}`}>{email}</a></li>}
            {phone && <li><Phone size={15} aria-hidden />{phoneHref ? <a href={phoneHref}>Telefone: {phone}</a> : <span>Telefone: {phone}</span>}</li>}
            {whatsapp && <li><WhatsAppIcon size={15} />{whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp: {whatsapp}</a> : <span>WhatsApp: {whatsapp}</span>}</li>}
            {contact.show_address && address && <li><MapPin size={15} aria-hidden /><span>{address}</span></li>}
          </ul>}
          {trackingCard && <section className="reference-footer-tracking" aria-label="Rastreamento de pedidos" style={{ background: tracking.background, borderColor: tracking.border_color }}>
            <div className="reference-footer-tracking-heading">
              <Truck size={32} strokeWidth={1.8} style={{ color: tracking.icon_color }} aria-hidden />
              <div>{tracking.title.trim() && <h2>{tracking.title}</h2>}{tracking.description.trim() && <p>{tracking.description}</p>}</div>
            </div>
            <a href={trackingHref} className="reference-footer-tracking-button" data-store-button="" style={{ background: tracking.button_bg, color: tracking.button_text, '--brand-action': tracking.button_bg } as CSSProperties}>
              <MapPin size={20} aria-hidden /><span>{tracking.button_label.trim() || 'Rastrear meu pedido'}</span><ArrowRight size={20} aria-hidden />
            </a>
          </section>}
        </div>
        {tabItems.map(tab => {
          const links = tab.links.filter(l => l.enabled && l.label.trim()).map(l => ({ l, href: footerLinkHref(l, store, store.home?.collections ?? []) })).filter(x => x.href && !(trackingCard && x.href === trackingHref));
          if (!links.length) return null;
          return <nav key={tab.id} aria-label={tab.title} className="reference-footer-col">
            <h2 className="reference-footer-title" style={{ fontSize: text.title_size, fontWeight: text.title_weight, letterSpacing: '0.02em' }}>{tab.title}</h2>
            <ul>{links.map(({ l, href }) => <li key={l.id}><PolicyLink store={store} includeCustomPages pageId={l.target === 'page' ? l.page : undefined} href={href!} target={l.new_tab ? '_blank' : undefined} rel={l.new_tab ? 'noopener noreferrer' : undefined} style={{ fontSize: text.link_size, letterSpacing: 'normal' }}>{l.label}</PolicyLink></li>)}</ul>
          </nav>;
        })}
      </div>
      {(paymentItems.length > 0 || trustItems.length > 0) && <div className="reference-footer-images">
        {[...paymentItems.map(i => [i, payments.height] as const), ...trustItems.map(i => [i, trust.height] as const)].map(([i, h]) => <img key={i.id} src={i.url} alt={i.alt} loading="lazy" style={{ height: Math.round(h * (i.size ?? 100) / 100) }} />)}
      </div>}
      {(showIdentity || showLegalAddress) && <div className="reference-footer-legal">
        {showIdentity && <div className="reference-footer-legal-item">
          <span className="reference-footer-legal-icon"><Store size={16} aria-hidden /></span>
          <div><p className="reference-footer-legal-name">{tradeName}</p>{legalName && <p>Razão Social: {legalName}</p>}{cnpj && <p>CNPJ: {cnpj}</p>}</div>
        </div>}
        {showLegalAddress && <div className="reference-footer-legal-item">
          <span className="reference-footer-legal-icon"><FileText size={16} aria-hidden /></span>
          <p>{[address, legal.extra_text.trim()].filter(Boolean).join('. ')}</p>
        </div>}
      </div>}
      {company.show_copyright && <div className="reference-footer-copy">
        <p>Copyright © {new Date().getFullYear()} {tradeName}. Todos os direitos reservados.</p>
        {(legalName || cnpj || legal.copyright_extra.trim()) && <p>{[legalName, cnpj && `CNPJ ${cnpj}`, legal.copyright_extra.trim()].filter(Boolean).join(' | ')}</p>}
      </div>}
    </div>
  </footer>;
}

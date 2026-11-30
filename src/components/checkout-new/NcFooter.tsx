import { ChevronRight, LockKeyhole, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Store, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogTrigger, DialogPortal, DialogOverlay, DialogTitle, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { StoreSettings } from '@/lib/product-types';
import type { NewCheckoutConfig } from '@/lib/new-checkout';
import type { PaymentMethodsConfig } from '@/lib/payment-methods';
import { checkoutCopyright, checkoutFooterPolicies, checkoutFooterPayments, resolveCheckoutFooter } from '@/lib/checkout-footer';
import { PixIcon } from '@/components/store/VerifiedBadge';

function Brand({ name }: { name: string }) {
  const n = name.toLowerCase();
  if (n === 'pix') return <PixIcon size={26} />;
  return <svg viewBox="0 0 64 32" role="img" aria-label={name}>
    {n.includes('master') ? <><circle cx="25" cy="16" r="12" className="nc-brand-master" /><circle cx="39" cy="16" r="12" className="nc-brand-master-second" /></>
      : n.includes('elo') ? <><text x="4" y="23" className="nc-brand-elo">elo</text><circle cx="45" cy="18" r="3" className="nc-brand-master-second" /><circle cx="53" cy="18" r="3" className="nc-brand-elo-blue" /><circle cx="61" cy="18" r="3" className="nc-brand-master" /></>
      : n.includes('american') || n.includes('amex') ? <><rect x="2" y="2" width="60" height="28" rx="3" className="nc-brand-amex-bg" /><text x="32" y="22" textAnchor="middle" className="nc-brand-amex">AMEX</text></>
      : <text x="32" y="23" textAnchor="middle" className="nc-brand-visa">{n.includes('visa') ? 'VISA' : name}</text>}
  </svg>;
}
export function NcFooter({ store, config, payments, preview = false }: { store: StoreSettings; config?: NewCheckoutConfig['footer']; payments: PaymentMethodsConfig; preview?: boolean }) {
  const f = resolveCheckoutFooter(config, store);
  const brands = checkoutFooterPayments(payments);
  const policies = checkoutFooterPolicies(f);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? f.email.trim() : '';
  const whatsapp = f.whatsapp.replace(/\D/g, '');
  const hasWhatsapp = whatsapp.length >= 10 && whatsapp.length <= 15;
  const seals = [{ label: f.secure_label, Icon: ShieldCheck }, { label: f.protected_label, Icon: LockKeyhole }, { label: f.support_label, Icon: MessageCircle }].filter(s => s.label.trim());
  const style = { '--nc-footer-bg': f.bg, '--nc-footer-text': f.text_color, '--nc-footer-accent': f.accent, '--nc-footer-radius': `${f.radius}px`, '--nc-footer-gap': `${f.gap}px`, '--nc-footer-logo': `${f.logo_width}px` } as CSSProperties;
  return <footer ref={setPortalContainer} className="nc-footer" data-nc-type="content" style={style}>
    <div className="nc-footer-inner">
      {f.security_visible && <>
        {(f.security_title.trim() || f.security_subtitle.trim()) && <div className="nc-footer-secure"><ShieldCheck aria-hidden /><div>{f.security_title.trim() && <h2 data-nc-type="title">{f.security_title}</h2>}{f.security_subtitle.trim() && <p data-nc-type="content">{f.security_subtitle}</p>}</div></div>}
        {seals.length > 0 && <div className="nc-footer-seals">{seals.map(({ label, Icon }, i) => <div key={i} className="nc-footer-seal"><Icon aria-hidden /><span data-nc-type="product">{label}</span></div>)}</div>}
      </>}
      {f.payments_visible && brands.length > 0 && <section className="nc-footer-payments"><h2 data-nc-type="title">Formas de pagamento</h2><div className="nc-footer-brands">{brands.map((name, i) => <div key={`${name}-${i}`} className="nc-footer-brand" title={name}><Brand name={name} /></div>)}</div>{f.payments_text.trim() && <p data-nc-type="secondary">{f.payments_text}</p>}</section>}
      {f.logo_visible && f.logo_url && <img className="nc-footer-logo" data-store-logo={f.company_name === 'PRAXIS' && (!config?.logo_url || config.logo_url === store.footer_logo_url || config.logo_url === store.logo_url)} src={f.logo_url} alt={f.company_name || store.name} />}
      {f.contact_visible && (email || hasWhatsapp || f.address.trim()) && <section className="nc-footer-block"><h2 data-nc-type="title">Contato</h2>{email && <div className="nc-footer-row"><Mail aria-hidden /><a href={`mailto:${email}`} onClick={preview ? e => e.preventDefault() : undefined}>{email}</a></div>}{hasWhatsapp && <div className="nc-footer-row"><Phone aria-hidden /><a href={`https://wa.me/${whatsapp.startsWith('55') ? whatsapp : `55${whatsapp}`}`} onClick={preview ? e => e.preventDefault() : undefined}>{f.whatsapp}</a></div>}{f.address.trim() && <div className="nc-footer-row"><MapPin aria-hidden /><p>{f.address}</p></div>}</section>}
      {f.company_visible && (f.company_name.trim() || f.legal_name.trim() || f.cnpj.trim() || f.text.trim()) && <section className="nc-footer-block"><h2 data-nc-type="title">Informações da empresa</h2><div className="nc-footer-row nc-footer-company"><Store aria-hidden /><div>{f.company_name.trim() && <p data-nc-type="product">{f.company_name}</p>}{f.legal_name.trim() && <p>{f.legal_name}</p>}{f.cnpj.trim() && <p data-nc-type="secondary">CNPJ: {f.cnpj}</p>}{f.text.trim() && <p>{f.text}</p>}</div></div></section>}
      {policies.length > 0 && <nav className="nc-footer-block" aria-label="Políticas e atendimento"><h2 data-nc-type="title">Políticas e atendimento</h2>{policies.map(p => <Dialog key={p.id}>
        <DialogTrigger asChild><Button type="button" variant="ghost" className="nc-footer-policy"><span>{p.name}</span><ChevronRight aria-hidden /></Button></DialogTrigger>
        <DialogPortal container={portalContainer}><DialogOverlay className="bg-foreground/50" /><DialogPrimitive.Content className="nc-policy-dialog" aria-describedby={undefined}>
          <header className="nc-policy-header"><DialogTitle data-nc-type="title">{p.name}</DialogTitle><DialogClose asChild><Button type="button" variant="ghost" size="icon" aria-label="Fechar política"><X aria-hidden /></Button></DialogClose></header>
          <div className="nc-policy-text" data-nc-type="content" tabIndex={0} role="region" aria-label={p.name}>{p.text}</div>
          <div className="nc-policy-actions"><DialogClose asChild><Button type="button" className="nc-policy-close" data-nc-type="button">Fechar</Button></DialogClose></div>
        </DialogPrimitive.Content></DialogPortal>
      </Dialog>)}</nav>}
      {f.copyright_visible && <div className="nc-footer-copyright" data-nc-type="secondary"><p>{checkoutCopyright(f, new Date().getFullYear())}</p>{f.cnpj.trim() && <p>CNPJ: {f.cnpj}</p>}</div>}
    </div>
  </footer>;
}
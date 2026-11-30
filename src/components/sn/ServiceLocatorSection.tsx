import { resolveHomeSectionTypography } from '@/lib/home-sections';
import { lazy, Suspense, useId, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { ArrowLeft, ArrowUpRight, Headphones, MapPin } from 'lucide-react';
import { COLLECTION_ICONS } from '@/lib/collection-icons';
import type { HomeSection } from '@/lib/home-sections';
import { DEFAULT_SERVICE_LOCATOR, resolveAssistanceFlow, serviceContactHref, supplierMapHref } from '@/lib/service-locator';
import { formatServiceCep } from '@/lib/service-tickets';
const ServiceTicketForm = lazy(() => import('./ServiceTicketForm'));

/** Encaixe nas páginas de produto: sem respiro lateral próprio (a coluna já tem), espaço externo e fundo de ponta a ponta no celular. */
export type LocatorPlacement = {fullBleed?: boolean | undefined; spacingTop: number; spacingBottom: number; editorId?: string | undefined};

/**
 * Página inicial e produtos abrem o mesmo fluxo de rede/chamado quando habilitado.
 * Sem esse fluxo, conserva a mensagem anterior.
 */
export function ServiceLocatorSection({section, placement, storeId, productId, preview = false}: {section: HomeSection; placement?: LocatorPlacement | undefined; storeId?: string | undefined; productId?: string | undefined; preview?: boolean}) {
  section = resolveHomeSectionTypography(section);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState(false);
  const [step, setStep] = useState<'search'|'options'|'ticket'>('search');
  const [cepError, setCepError] = useState('');
  const focusHeading = useRef<HTMLHeadingElement>(null); const inputId = useId();
  if (!section.enabled) return null;
  const l = {...DEFAULT_SERVICE_LOCATOR, ...section.locator};
  const flow = resolveAssistanceFlow(l.assistance);
  const useFlow = flow.enabled && !!storeId;
  const networkHref = supplierMapHref(flow.network_url);
  const CardIcon = (COLLECTION_ICONS[l.card_icon] ?? COLLECTION_ICONS['map-pin'])?.Icon ?? MapPin;
  const contactHref = l.show_contact ? serviceContactHref(l) : null;
  const showTitle = section.show_title && !!section.title.trim();
  const showSubtitle = section.show_subtitle && !!section.subtitle.trim();
  const showForm = l.show_search || l.show_button;
  const vars = {
    '--sl-bg': section.section_bg || 'transparent', '--sl-radius': `${section.radius}px`, '--sl-padding': `${section.padding}px`,
    '--sl-max': `${l.max_width}px`, '--sl-gap': `${l.gap}px`,
    '--sl-title': section.title_color || 'var(--foreground)', '--sl-title-size': `${section.title_size}px`,
    '--sl-subtitle': section.subtitle_color || 'var(--muted-foreground)', '--sl-subtitle-size': `${section.subtitle_size}px`,
    '--sl-heading-gap': `${section.heading_gap}px`,
    '--sl-input-bg': l.input_bg, '--sl-input-text': l.input_text, '--sl-input-border': l.input_border, '--sl-input-radius': `${l.input_radius}px`,
    '--sl-button-bg': l.button_bg, '--sl-button-text': l.button_text, '--sl-button-radius': `${l.button_radius}px`, '--sl-button-height': `${l.button_height}px`,
    '--sl-card-bg': l.card_bg, '--sl-card-icon': l.card_icon_color, '--sl-card-text': l.card_text_color,
    '--sl-card-height': `${l.card_height}px`, '--sl-card-radius': `${l.card_radius}px`, '--sl-card-padding': `${l.card_padding}px`,
    '--sl-contact-bg': l.contact_bg, '--sl-contact-text': l.contact_text,
    textAlign: section.align,
  } as CSSProperties;
  function move(next: 'search'|'options'|'ticket') { setStep(next); setCepError(''); requestAnimationFrame(() => { if (next === 'search') document.getElementById(inputId)?.focus({preventScroll:true}); else focusHeading.current?.focus({ preventScroll: true }); }); }
  function submit(event: SyntheticEvent) {
    event.preventDefault();
    if (!useFlow) { setNotice(true); return; }
    if (query.replace(/\D/g,'').length !== 8) { setCepError('Informe um CEP com 8 dígitos.'); return; }
    move('options');
  }
  const editorId = placement?.editorId ?? section.id;
  const SearchForm = preview ? 'div' : 'form';
  const sectionClass = placement ? `service-locator service-locator-embedded${placement.fullBleed ? ' service-locator-bleed' : ''}` : 'service-locator px-4 py-6 md:px-6 md:py-10';
  const sectionStyle = placement ? {...vars, marginTop: placement.spacingTop, marginBottom: placement.spacingBottom} as CSSProperties : vars;
  return <section className={sectionClass} data-editor-section={editorId} data-editor-section-id={editorId} style={sectionStyle}>
    <div className="service-locator-box">
      {(!useFlow || step === 'search') && (showTitle || showSubtitle) && <div className="service-locator-head">
        {showTitle && <h2 className="service-locator-title font-sn-display" style={{fontSize:'var(--sl-title-size)'}}>{section.title}</h2>}
        {showSubtitle && <p className="service-locator-subtitle" style={{fontSize:'var(--sl-subtitle-size)'}}>{section.subtitle}</p>}
      </div>}
      {(!useFlow || step === 'search') && showForm && <SearchForm className={`service-locator-form ${l.button_width === 'full' ? 'service-locator-form-stacked' : ''}`} onSubmit={preview ? undefined : submit} onKeyDown={preview ? e => { if (e.key === 'Enter') submit(e); } : undefined} role="search" aria-label={section.title || l.search_placeholder}>
        {l.show_search && <label className="service-locator-field">
          {l.show_input_icon && <MapPin size={18} aria-hidden className="shrink-0 opacity-70"/>}
          <span className="sr-only">{l.search_placeholder || 'Cidade ou CEP'}</span>
          <input id={inputId} type="text" inputMode={useFlow ? 'numeric' : 'text'} maxLength={useFlow ? 9 : undefined} autoComplete="postal-code" value={query} placeholder={l.search_placeholder} aria-invalid={!!cepError} aria-describedby={cepError ? `${inputId}-error` : undefined} onChange={e => { setQuery(useFlow ? formatServiceCep(e.target.value) : e.target.value); setNotice(false); setCepError(''); }}/>
        </label>}
        {l.show_button && <button type={preview ? 'button' : 'submit'} onClick={preview ? submit : undefined} className="service-locator-button" data-store-button={useFlow ? '' : undefined}>{l.button_label || 'Buscar'}</button>}
      </SearchForm>}
      {cepError && <p id={`${inputId}-error`} className="service-ticket-error" role="alert">{cepError}</p>}
      {!useFlow && notice && l.unavailable_message.trim() && <p className="service-locator-notice" role="status">{l.unavailable_message}</p>}
      {(!useFlow || step === 'search') && l.show_card && <div className="service-locator-card">
        <CardIcon size={44} strokeWidth={1.6} aria-hidden className="service-locator-card-icon"/>
        {l.card_title.trim() && <h3 className="service-locator-card-title font-sn-display">{l.card_title}</h3>}
        {l.card_description.trim() && <p className="service-locator-card-description">{l.card_description}</p>}
      </div>}
      {useFlow && step !== 'search' && <div className="service-assistance-flow">
        <button type="button" className="service-assistance-back" onClick={() => move(step === 'ticket' ? 'options' : 'search')}><ArrowLeft size={16} aria-hidden/>{step === 'ticket' ? 'Voltar às opções' : 'Alterar CEP'}</button>
        <h3 ref={focusHeading} tabIndex={-1} className="service-assistance-title">{step === 'ticket' ? flow.ticket_title : flow.options_title}</h3>
        {step === 'options' && <>
          <p>{flow.options_description}</p><p className="service-assistance-cep"><MapPin size={16} aria-hidden/>CEP informado: {formatServiceCep(query)}</p>
          <div className="service-assistance-options">
            <article className="service-assistance-option"><MapPin size={32} strokeWidth={1.7} aria-hidden/><h4>{flow.network_title}</h4><p>{flow.network_description}</p>{networkHref ? <a href={networkHref} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="service-locator-button" data-store-button="" onClick={e => { if (preview) e.preventDefault(); }}>{flow.network_button}<ArrowUpRight size={18} aria-hidden/></a> : <p className="service-assistance-unavailable">O link de consulta ainda não foi disponibilizado. Fale com a loja.</p>}</article>
            {flow.tickets_enabled && <article className="service-assistance-option"><Headphones size={32} strokeWidth={1.7} aria-hidden/><h4>{flow.ticket_title}</h4><p>{flow.ticket_description}</p><button type="button" data-store-button="" className="service-locator-button" onClick={() => move('ticket')}>{flow.ticket_button}<ArrowUpRight size={18} aria-hidden/></button></article>}
          </div>
        </>}
        {step === 'ticket' && <Suspense fallback={<p role="status">Carregando formulário…</p>}><ServiceTicketForm storeId={storeId!} productId={productId} sectionId={section.id} cep={query} lines={flow.line_options} preview={preview}/></Suspense>}
      </div>}
      {contactHref && <div className="service-locator-contact-wrap"><a className="service-locator-contact" href={contactHref} target={contactHref.startsWith('https://') ? '_blank' : undefined} rel={contactHref.startsWith('https://') ? 'noopener noreferrer' : undefined}>{l.contact_label || 'Falar com o suporte'}</a></div>}
    </div>
  </section>;
}

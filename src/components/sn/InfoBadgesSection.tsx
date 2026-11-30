import { resolveHomeSectionTypography } from '@/lib/home-sections';
import { useEffect, useState, type CSSProperties } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON } from '@/lib/collection-icons';
import type { HomeSection, InfoBadge } from '@/lib/home-sections';

/** Editable seals: the original horizontal cards or a centered reference grid. */
export function InfoBadgesSection({section, device, preview = false}: {section: HomeSection; device?: 'mobile' | 'desktop' | undefined; preview?: boolean}) {
  section = resolveHomeSectionTypography(section);
  const badges = section.badges ?? [];
  const scale = (section.badge_size ?? 100) / 100;
  const reference = section.badge_model === 'grid';
  if (!section.enabled || (!badges.length && !preview)) return null;
  const sectionStyle: CSSProperties = {background: section.section_bg || 'transparent'};
  const mobile = section.mobile, desktop = section.desktop;
  const mobileCarousel = mobile.mode === 'carousel';
  const card = (badge: InfoBadge) => <BadgeCard key={badge.id} badge={badge} section={section} scale={scale}/>;
  const grid = (columns: number, gap: number, className: string) => (
    <div className={className} style={{gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap}}>
      {badges.map(card)}
    </div>
  );
  return (
    <section data-editor-section={section.id} data-editor-section-id={section.id} data-info-badges-model={section.badge_model ?? 'cards'} className="px-4 py-6 md:px-6" style={sectionStyle}>
      <div className="mx-auto max-w-6xl" style={reference ? {borderTop: `1px solid ${section.border_color || '#e5e7eb'}`, paddingTop: 36, paddingBottom: 12} : undefined}>
        {section.show_title && section.title && <h2 className="font-sn-display font-bold" style={{fontSize: section.title_size, color: section.title_color, textAlign: section.align}}>{section.title}</h2>}
        {section.show_subtitle && section.subtitle && <p style={{fontSize: section.subtitle_size, color: section.subtitle_color, textAlign: section.align, marginTop: section.heading_gap}}>{section.subtitle}</p>}
        <div style={{marginTop: (section.show_title && section.title) || (section.show_subtitle && section.subtitle) ? section.content_gap : 0}}>
          {device === 'mobile' || device === 'desktop' ? (
            device === 'mobile'
              ? (mobileCarousel ? <BadgeCarousel badges={badges} section={section} scale={scale} config={mobile}/> : grid(mobile.columns, mobile.gap, 'grid'))
              : grid(desktop.columns, desktop.gap, 'grid')
          ) : (
            <>
              <div className="md:hidden">{mobileCarousel ? <BadgeCarousel badges={badges} section={section} scale={scale} config={mobile}/> : grid(mobile.columns, mobile.gap, 'grid')}</div>
              <div className="hidden md:block">{grid(desktop.columns, desktop.gap, 'grid')}</div>
            </>
          )}
        </div>
        {!badges.length && preview && <div className="rounded-xl border border-dashed border-sn-line p-8 text-center text-sm text-muted-foreground">Adicione selos a esta seção no painel de propriedades.</div>}
      </div>
    </section>
  );
}

function BadgeCard({badge, section, scale}: {badge: InfoBadge; section: HomeSection; scale: number}) {
  const icon = COLLECTION_ICONS[badge.icon] ?? COLLECTION_ICONS[DEFAULT_COLLECTION_ICON];
  const Icon = icon?.Icon;
  const iconColor = badge.icon_color || section.icon_color || '#6e0d46';
  const reference = section.badge_model === 'grid';
  return (
    <div data-info-badge={badge.id} className={`flex min-w-0 items-center bg-card ${reference ? 'flex-col text-center' : ''}`} style={{
      gap: Math.round(12 * scale), padding: Math.round((section.padding ?? 14) * scale),
      borderRadius: section.radius, borderWidth: section.border_width, borderStyle: 'solid',
      borderColor: badge.border_color || section.border_color || '#e5e0e6',
      background: badge.background || section.background || undefined,
    }}>
      {Icon && <Icon aria-hidden="true" size={Math.round((section.icon_size ?? 24) * scale)} strokeWidth={1.8} className="shrink-0" style={{color: iconColor}}/>}
      <div className="min-w-0">
        <p className={reference ? 'font-semibold' : 'font-bold leading-tight'} style={{fontSize: Math.round((reference ? 15 : 13) * scale), lineHeight: reference ? 1.35 : undefined, overflowWrap: 'anywhere', color: badge.title_color || section.title_color || iconColor}}>{badge.title}</p>
        <p className="leading-snug" style={{fontSize: Math.round((reference ? 13 : 11.5) * scale), lineHeight: reference ? 1.5 : undefined, letterSpacing: reference ? '.2px' : undefined, overflowWrap: 'anywhere', color: badge.subtitle_color || section.subtitle_color || '#6b6570', marginTop: reference ? 6 : 2}}>{badge.subtitle}</p>
      </div>
    </div>
  );
}

function BadgeCarousel({badges, section, scale, config}: {badges: InfoBadge[]; section: HomeSection; scale: number; config: HomeSection['mobile']}) {
  const [viewport, api] = useEmblaCarousel({loop: badges.length > 1, align: 'center'});
  const [selected, setSelected] = useState(0);
  useEffect(() => {if (!api) return; const u = () => setSelected(api.selectedScrollSnap()); u(); api.on('select', u); api.on('reInit', u); return () => {api.off('select', u); api.off('reInit', u);};}, [api]);
  useEffect(() => {
    if (!api || !config.autoplay || badges.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => api.scrollNext(), config.interval);
    return () => window.clearInterval(t);
  }, [api, config.autoplay, config.interval, badges.length]);
  const accent = section.icon_color || '#6e0d46';
  return (
    <div>
      <div ref={viewport} className="overflow-hidden touch-pan-y">
        <div className="flex">
          {badges.map(badge => <div key={badge.id} className="min-w-0 shrink-0 grow-0 basis-full px-0.5"><BadgeCard badge={badge} section={section} scale={scale}/></div>)}
        </div>
      </div>
      {badges.length > 1 && (config.arrows || config.dots) && (
        <div className="mt-3 flex items-center justify-center gap-3">
          {config.arrows && <button type="button" aria-label="Selo anterior" onClick={() => api?.scrollPrev()} className="p-1" style={{color: accent}}><ChevronLeft size={22}/></button>}
          {config.dots && <div className="flex flex-wrap justify-center gap-2">{badges.map((badge, i) => <button key={badge.id} type="button" aria-label={`Ir para selo ${i + 1}`} aria-current={selected === i} onClick={() => api?.scrollTo(i)} className="size-2.5 rounded-full transition-opacity" style={{background: accent, opacity: selected === i ? 1 : 0.3}}/>)}</div>}
          {config.arrows && <button type="button" aria-label="Próximo selo" onClick={() => api?.scrollNext()} className="p-1" style={{color: accent}}><ChevronRight size={22}/></button>}
        </div>
      )}
    </div>
  );
}

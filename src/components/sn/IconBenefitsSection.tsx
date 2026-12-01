import { resolveHomeSectionTypography } from '@/lib/home-sections';
import type { CSSProperties } from 'react';
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON } from '@/lib/collection-icons';
import { DEFAULT_BENEFITS_STYLE, visibleIconBenefits } from '@/lib/icon-benefits';
import type { HomeSection } from '@/lib/home-sections';
import { LuminousHomeIcon } from './LuminousHomeIcon';
import './home-luminous-finish.css';

export function IconBenefitsSection({section,device}: {section:HomeSection;device?:'mobile'|'desktop'|undefined}){
  section = resolveHomeSectionTypography(section);
  if(!section.enabled)return null;
  const items=visibleIconBenefits(section.benefit_items??[]), config={...DEFAULT_BENEFITS_STYLE,...section.benefits_style};
  const luminous=config.finish==='luminous';
  const vars={
    '--benefits-bg':section.section_bg||'var(--background)', '--benefits-icon':section.icon_color||'var(--collection-indicator-active-default)',
    '--benefits-heading':section.title_color||'var(--foreground)', '--benefits-title':config.title_color||'var(--foreground)',
    '--benefits-description':config.description_color||'var(--muted-foreground)',
    '--benefits-heading-size':`${section.title_size}px`, '--benefits-heading-weight':config.heading_weight,
    '--benefits-title-size':`${config.title_size}px`, '--benefits-description-size':`${config.description_size}px`,
    '--benefits-gap':`${config.gap}px`, '--benefits-spacing':`${config.spacing}px`,
    '--benefits-padding-top':`${config.padding_top}px`, '--benefits-padding-bottom':`${config.padding_bottom}px`,
    '--benefits-heading-gap':`${section.show_title&&section.title?section.content_gap:0}px`,
    '--benefits-card-radius':`${config.card_radius??16}px`, '--benefits-card-padding':`${config.card_padding??18}px`,
    '--benefits-columns':device==='mobile'?1:section.desktop.columns,
    textAlign:section.align,
  } as CSSProperties;
  return <section className="icon-benefits-section px-5 md:px-6" data-home-finish={luminous?'luminous':undefined} data-editor-section={section.id} data-editor-section-id={section.id} style={vars}>
    <div className="mx-auto max-w-3xl">
      {section.show_title&&section.title&&<h2 className="icon-benefits-heading font-sn-display" style={{fontSize:'var(--benefits-heading-size)'}}>{section.title}</h2>}
      <div className={`icon-benefits-list ${device?'icon-benefits-forced':''}`}>
        {items.map((item,index)=>{
          const Icon=(COLLECTION_ICONS[item.icon]??COLLECTION_ICONS[DEFAULT_COLLECTION_ICON])?.Icon;
          const itemVars={
            '--benefit-icon-color':item.icon_color||'var(--benefits-icon)', '--benefit-title-color':item.title_color||'var(--benefits-title)',
            '--benefit-description-color':item.description_color||'var(--benefits-description)',
            '--benefit-icon-size':`${item.icon_size??section.icon_size}px`, '--benefit-title-size':item.title_size?`${item.title_size}px`:'var(--benefits-title-size)',
            '--benefit-description-size':item.description_size?`${item.description_size}px`:'var(--benefits-description-size)',
            '--benefit-gap':item.gap!==undefined?`${item.gap}px`:'var(--benefits-gap)', '--benefit-spacing':`${item.spacing??0}px`,
            '--home-shine-delay':`${index*0.45}s`,
          } as CSSProperties;
          return <div key={item.id} data-benefit-id={item.id} className="icon-benefit" style={itemVars}>
            {Icon&&(luminous?<span className="icon-benefit-emblem" data-icon-finish={section.icon_background?'clean':undefined} style={section.icon_background?{background:section.icon_background,boxShadow:`inset 0 0 0 1px color-mix(in srgb, ${section.icon_color||'var(--benefits-icon)'} 12%, transparent)`}:undefined}><LuminousHomeIcon Icon={Icon} color={item.icon_color||section.icon_color||'#b35309'} className="icon-benefit-icon"/></span>:<Icon className="icon-benefit-icon" strokeWidth={1.6}/>)}
            <div className="min-w-0"><h3 className="icon-benefit-title font-bold" style={{fontSize:'var(--benefit-title-size)'}}>{item.title}</h3><p className="icon-benefit-description" style={{fontSize:'var(--benefit-description-size)'}}>{item.description}</p></div>
          </div>;
        })}
      </div>
    </div>
  </section>;
}

import { useId } from 'react';
import { ROOT_STOREFRONT_ID } from '@/lib/storefront-urls';

// Shared Vivellar product guarantee. Edit its copy and appearance here, not in each product.
const ACCENT = '#e85d00';
const INK = '#374151';
const COPY = '#626873';
const SEAL_EDGE = 'M121.4 7.4 Q128.0 4.0 134.6 7.4 Q141.2 10.7 148.4 8.9 Q155.6 7.1 161.3 11.9 Q167.0 16.6 174.4 16.5 Q181.8 16.3 186.3 22.2 Q190.8 28.1 198.0 29.6 Q205.3 31.1 208.4 37.8 Q211.4 44.6 218.2 47.6 Q224.9 50.7 226.4 58.0 Q227.9 65.2 233.8 69.7 Q239.7 74.2 239.5 81.6 Q239.4 89.0 244.1 94.7 Q248.9 100.4 247.1 107.6 Q245.3 114.8 248.6 121.4 Q252.0 128.0 248.6 134.6 Q245.3 141.2 247.1 148.4 Q248.9 155.6 244.1 161.3 Q239.4 167.0 239.5 174.4 Q239.7 181.8 233.8 186.3 Q227.9 190.8 226.4 198.0 Q224.9 205.3 218.2 208.4 Q211.4 211.4 208.4 218.2 Q205.3 224.9 198.0 226.4 Q190.8 227.9 186.3 233.8 Q181.8 239.7 174.4 239.5 Q167.0 239.4 161.3 244.1 Q155.6 248.9 148.4 247.1 Q141.2 245.3 134.6 248.6 Q128.0 252.0 121.4 248.6 Q114.8 245.3 107.6 247.1 Q100.4 248.9 94.7 244.1 Q89.0 239.4 81.6 239.5 Q74.2 239.7 69.7 233.8 Q65.2 227.9 58.0 226.4 Q50.7 224.9 47.6 218.2 Q44.6 211.4 37.8 208.4 Q31.1 205.3 29.6 198.0 Q28.1 190.8 22.2 186.3 Q16.3 181.8 16.5 174.4 Q16.6 167.0 11.9 161.3 Q7.1 155.6 8.9 148.4 Q10.7 141.2 7.4 134.6 Q4.0 128.0 7.4 121.4 Q10.7 114.8 8.9 107.6 Q7.1 100.4 11.9 94.7 Q16.6 89.0 16.5 81.6 Q16.3 74.2 22.2 69.7 Q28.1 65.2 29.6 58.0 Q31.1 50.7 37.8 47.6 Q44.6 44.6 47.6 37.8 Q50.7 31.1 58.0 29.6 Q65.2 28.1 69.7 22.2 Q74.2 16.3 81.6 16.5 Q89.0 16.6 94.7 11.9 Q100.4 7.1 107.6 8.9 Q114.8 10.7 121.4 7.4Z';

export function ProductGuaranteeSection({ storeId }: { storeId: string }) {
  const id = useId();
  if (storeId !== ROOT_STOREFRONT_ID) return null;

  return (
    <section data-product-guarantee aria-label="Garantia Vivellar" className="mx-auto mt-10 max-w-[640px] border-t border-sn-line py-8 text-center" style={{ color: INK }}>
      <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: ACCENT }}>Compre com tranquilidade</p>
      <h2 className="mt-3 font-semibold leading-tight" style={{ fontSize: 'clamp(22px, 5.8vw, 28px)', fontWeight: 600 }}>
        <span className="block">Sua satisfação</span>
        <span className="block">em <span style={{ color: ACCENT }}>primeiro lugar.</span></span>
      </h2>

      <svg role="img" aria-label="Garantia Vivellar: 7 dias" viewBox="0 0 256 256" width="224" height="224" className="mx-auto my-5 block h-auto w-48 max-w-full sm:w-56" style={{ color: ACCENT, fontFamily: 'inherit' }}>
        <defs>
          <path id={`${id}-top`} d="M38 128a90 90 0 0 1 180 0" />
          <path id={`${id}-bottom`} d="M32 128a96 96 0 0 0 192 0" />
        </defs>
        <path d={SEAL_EDGE} fill="currentColor" />
        <circle cx="128" cy="128" r="114" fill="#fdfdfd" />
        <circle cx="128" cy="128" r="108" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="128" cy="128" r="78" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".55" />
        <g fill="currentColor" fontSize="16" fontWeight="600" letterSpacing="2.6" textAnchor="middle">
          <text><textPath href={`#${id}-top`} startOffset="50%">GARANTIA</textPath></text>
          <text><textPath href={`#${id}-bottom`} startOffset="50%">VIVELLAR</textPath></text>
        </g>
        <path d="m128 58 13 6v11c0 8-5 13-13 17-8-4-13-9-13-17V64Z" fill="#fdfdfd" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="m122 74 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="currentColor" textAnchor="middle" fontWeight="700">
          <text x="128" y="169" fontSize="96">7</text>
          <text x="128" y="198" fontSize="23" letterSpacing="1.5">DIAS</text>
        </g>
      </svg>

      <h3 className="font-semibold leading-snug" style={{ fontSize: 20, fontWeight: 600 }}>7 dias para mudar de ideia</h3>
      <div className="mx-auto mt-3 max-w-xl space-y-3 text-[15px] leading-relaxed" style={{ color: COPY }}>
        <p>Após receber o produto, você tem 7 dias corridos para solicitar a devolução por arrependimento.</p>
        <p>Para saber como solicitar, consulte nossa política de trocas e devoluções.</p>
      </div>

      <div className="mt-6 flex items-center justify-center gap-3 border-t pt-5 text-sm leading-relaxed" style={{ color: COPY, borderColor: '#ffdfc7' }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" className="shrink-0" fill="none" stroke={ACCENT} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" /></svg>
        <p>Mais confiança para escolher o que faz parte do seu lar.</p>
      </div>
      <div className="mt-5 inline-flex items-center justify-center gap-2 text-[24px] font-semibold">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke={ACCENT} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 10 9-8 9 8v12h-7v-8h-4v8H3Z" /></svg>
        <span>Vivellar</span>
      </div>
    </section>
  );
}

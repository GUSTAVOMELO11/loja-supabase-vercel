import { useId, type CSSProperties, type ReactNode } from "react";
import {
  BadgeCheck, Clock, CreditCard, Gift, Headset, Lock, MapPinned, Package, Percent, RefreshCw, ShieldCheck, ShoppingCart, Truck, Undo2, type LucideIcon,
} from "lucide-react";

import { benefitShades, hasBenefit3d, mixHex, type BenefitIconStyle } from "@/lib/benefit-icons";
import { INFO_ICON_STROKE, infoIcon } from "@/lib/product-info";
import "./benefit-icon-finish.css";

/** Versão minimalista premium (traço fino) de cada ícone da biblioteca de benefícios. */
const MINIMAL: Record<string, LucideIcon> = {
  truck: Truck, cart: ShoppingCart, package: Package, tracking: MapPinned, shield: ShieldCheck, lock: Lock, "credit-card": CreditCard,
  warranty: BadgeCheck, return: Undo2, "rotate-both": RefreshCw, gift: Gift, clock: Clock, headset: Headset, percent: Percent,
};
export function minimalBenefitIcon(id: string): LucideIcon {
  return MINIMAL[id] ?? infoIcon(id);
}

type Shades = ReturnType<typeof benefitShades>;
type Ids = { g: string; gd: string; gl: string; gs: string; metal: string; tire: string; glass: string; gold: string; sh: string; clip: string };

/** Medalha com bordas recortadas (roseta), calculada uma vez. */
const ROSETTE = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 32; i++) {
    const r = i % 2 ? 17.2 : 19.6;
    const a = (Math.PI * 2 * i) / 32 - Math.PI / 2;
    pts.push(`${(32 + r * Math.cos(a)).toFixed(2)} ${(25 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

/** Traço "extrudado" (profundidade + gradiente + reflexo) para ícones lineares em escala 24. */
function Extruded({ children, s, ids, width = 2.5 }: { children: ReactNode; s: Shades; ids: Ids; width?: number }) {
  return (
    <g transform="scale(2.6667)" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <g transform="translate(0.3 0.6)" stroke={s.darker} strokeOpacity={0.5} strokeWidth={width}>{children}</g>
      <g stroke={`url(#${ids.gs})`} strokeWidth={width}>{children}</g>
      <g transform="translate(-0.22 -0.32)" stroke="#fff" strokeOpacity={0.45} strokeWidth={width * 0.26}>{children}</g>
    </g>
  );
}

function Shadow({ s, cx = 32, cy = 57, rx = 20 }: { s: Shades; cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={2.4} fill={s.darker} opacity={0.16} />;
}

function shape3d(id: string, s: Shades, ids: Ids): ReactNode {
  const g = `url(#${ids.g})`, gd = `url(#${ids.gd})`, gl = `url(#${ids.gl})`, f = `url(#${ids.sh})`;
  switch (id) {
    case "cart":
      return <>
        <Shadow s={s} cy={58} rx={23} />
        <g filter={f}>
          <path d="m25 10 13-5 12 7-13 6z" fill={`url(#${ids.gold})`} />
          <path d="m25 10 12 8v16l-12-8z" fill="#d9a956" />
          <path d="m37 18 13-6v15l-13 7z" fill="#ba8139" />
          <path d="m31 8 12 7 3-1-12-7z" fill="#fff0c2" />
          <path d="M7 12h8l7 31h30" fill="none" stroke={`url(#${ids.metal})`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m18 23 41-4-6 20-31 4z" fill={gd} />
          <path d="m19 24 37-3-5 15-28 4z" fill={g} />
          <path d="m19 24 37-3-1 4-35 4z" fill={gl} />
          <path d="m28 24 2 13m9-14 0 13m10-14-2 12M23 31l29-3" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.3" strokeLinecap="round" />
          <path d="m22 44-3 5h32" fill="none" stroke={`url(#${ids.metal})`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {[26,47].map(cx=><g key={cx}><circle cx={cx} cy="52" r="5.1" fill={`url(#${ids.tire})`} /><circle cx={cx} cy="52" r="2.7" fill={`url(#${ids.metal})`} /><circle cx={cx-.6} cy="51.3" r=".9" fill="#fff" opacity=".85" /></g>)}
          <path d="M7 11h7" stroke={s.dark} strokeWidth="5" strokeLinecap="round" />
          <path d="M7 10h6" stroke="#fff" strokeOpacity=".6" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      </>;
    case "truck":
      return (
        <>
          <Shadow s={s} rx={26} />
          <g filter={f}>
            <rect x="3" y="13" width="36" height="30" rx="4.5" fill={g} />
            <rect x="3" y="13" width="36" height="13" rx="4.5" fill={gl} />
            <rect x="9" y="30" width="18" height="2.6" rx="1.3" fill="#fff" opacity={0.35} />
            <rect x="9" y="35" width="11" height="2.6" rx="1.3" fill="#fff" opacity={0.25} />
            <path d="M39 21h10.8a4 4 0 0 1 3.3 1.8l6.3 9.4a4 4 0 0 1 .6 2.2V40a3 3 0 0 1-3 3H39z" fill={gd} />
            <path d="M43 25h6.6a2 2 0 0 1 1.7.9l4.3 6.4a.9.9 0 0 1-.75 1.4H43z" fill={`url(#${ids.glass})`} />
            <rect x="3" y="40" width="58" height="4.5" rx="2.2" fill={s.darker} />
            {[16, 48].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy="45" r="7.4" fill={`url(#${ids.tire})`} />
                <circle cx={cx} cy="45" r="3.4" fill={`url(#${ids.metal})`} />
                <circle cx={cx} cy="45" r="1.1" fill="#6b6b74" />
              </g>
            ))}
          </g>
        </>
      );
    case "package":
      return (
        <>
          <Shadow s={s} cy={58} rx={22} />
          <g filter={f}>
            <path d="M32 7 54 18 32 29 10 18z" fill={`url(#${ids.gl})`} />
            <path d="M32 7 54 18 32 29 10 18z" fill={s.light} opacity={0.85} />
            <path d="M10 18 32 29v27L10 45z" fill={g} />
            <path d="M32 29 54 18v27L32 56z" fill={gd} />
            <path d="M18 14 24 11l22 11-6 3z" fill={s.tint} opacity={0.9} />
            <path d="M40 25l6-3v13l-6 3z" fill={s.lighter} opacity={0.75} />
            <path d="M10 18 32 29 54 18" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={0.9} strokeLinejoin="round" />
            <path d="M32 29v27" stroke={s.darker} strokeOpacity={0.25} strokeWidth={0.8} />
          </g>
        </>
      );
    case "tracking":
      return (
        <>
          <ellipse cx="32" cy="55" rx="13" ry="3.4" fill={s.darker} opacity={0.18} />
          <ellipse cx="32" cy="55" rx="6.5" ry="1.8" fill="none" stroke={s.base} strokeOpacity={0.55} strokeWidth={1.2} />
          <g filter={f}>
            <path d="M32 5c-10.8 0-19.5 8.5-19.5 19.1C12.5 38 32 54.5 32 54.5S51.5 38 51.5 24.1C51.5 13.5 42.8 5 32 5z" fill={g} />
            <path d="M32 8.4c-8.9 0-16 6.9-16 15.6 0 3.6 1.3 7.4 3.3 11.1C18.7 24.6 23.6 13.4 34.4 8.6c-.8-.1-1.6-.2-2.4-.2z" fill="#fff" opacity={0.22} />
            <circle cx="32" cy="24" r="8.6" fill="#fff" />
            <circle cx="32" cy="24" r="8.6" fill="none" stroke={s.darker} strokeOpacity={0.15} strokeWidth={1} />
            <circle cx="32" cy="24" r="3.6" fill={gd} />
          </g>
        </>
      );
    case "shield":
      return (
        <>
          <Shadow s={s} cy={59.5} rx={16} />
          <g filter={f}>
            <path d="M32 4.5 53 12v16.8C53 43.4 44 52.8 32 59c-12-6.2-21-15.6-21-30.2V12z" fill={g} />
            <path d="M32 10 48 15.6v13.3C48 40.3 41.2 48 32 53.2 22.8 48 16 40.3 16 28.9V15.6z" fill={gd} />
            <path d="M32 4.5 11 12v16.8C11 43.4 20 52.8 32 59z" fill="#fff" opacity={0.14} />
            <path d="M23.5 31.5l6 6 11.5-12.5" fill="none" stroke={s.darker} strokeOpacity={0.35} strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" transform="translate(0.4 1)" />
            <path d="M23.5 31.5l6 6 11.5-12.5" fill="none" stroke="#fff" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </>
      );
    case "lock":
      return (
        <>
          <Shadow s={s} cy={59} rx={19} />
          <g filter={f}>
            <path d="M21 29v-8.5a11 11 0 0 1 22 0V29" fill="none" stroke={`url(#${ids.metal})`} strokeWidth={5.4} strokeLinecap="round" />
            <rect x="11" y="27" width="42" height="30" rx="7.5" fill={g} />
            <rect x="11" y="27" width="42" height="12" rx="7.5" fill={gl} />
            <circle cx="32" cy="39.5" r="4.4" fill={s.darker} />
            <rect x="30.2" y="40.5" width="3.6" height="9" rx="1.8" fill={s.darker} />
            <circle cx="31.2" cy="38.6" r="1.4" fill="#fff" opacity={0.35} />
          </g>
        </>
      );
    case "credit-card":
      return (
        <>
          <Shadow s={s} cy={57} rx={23} />
          <rect x="11" y="10" width="44" height="30" rx="5" fill={s.lighter} transform="rotate(-9 33 25)" />
          <g filter={f}>
            <rect x="6" y="20" width="50" height="33" rx="5.5" fill={g} />
            <g clipPath={`url(#${ids.clip})`}>
              <path d="M22 20h14L20 53H6z" fill="#fff" opacity={0.12} />
              <rect x="6" y="20" width="50" height="12" fill={gl} />
            </g>
            <rect x="12" y="30" width="11" height="8.5" rx="2" fill={`url(#${ids.gold})`} />
            <path d="M12 34.25h11M17.5 30v8.5" stroke="#9a7426" strokeOpacity={0.5} strokeWidth={0.7} />
            <rect x="12" y="44" width="25" height="3" rx="1.5" fill="#fff" opacity={0.75} />
            <rect x="40" y="44" width="9" height="3" rx="1.5" fill="#fff" opacity={0.5} />
          </g>
        </>
      );
    case "warranty":
      return (
        <>
          <g filter={f}>
            <path d="M22 37 15.5 58l7.3-3.4L27 61l5.6-20z" fill={gd} />
            <path d="M42 37l6.5 21-7.3-3.4L37 61l-5.6-20z" fill={g} />
            <path d={ROSETTE} fill={g} />
            <circle cx="32" cy="25" r="13.2" fill={gd} />
            <circle cx="32" cy="25" r="13.2" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.3} />
            <path d="M32 6c-9 0-16.5 6.6-17.6 15.3C18.4 13.5 26.8 9.6 35.6 10.3 35 8.7 33.5 6 32 6z" fill="#fff" opacity={0.18} />
            <path d="M25.8 25.4l4.2 4.2 8.4-9" fill="none" stroke="#fff" strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </>
      );
    case "return":
      return (
        <g filter={f}>
          <Extruded s={s} ids={ids} width={2.7}>
            <path d="M9 14 4 9l5-5" />
            <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
          </Extruded>
        </g>
      );
    case "rotate-both":
      return (
        <g filter={f}>
          <Extruded s={s} ids={ids} width={2.6}>
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M8 16H3v5" />
          </Extruded>
        </g>
      );
    case "gift":
      return (
        <>
          <Shadow s={s} cy={59} rx={20} />
          <g filter={f}>
            <path d="M31 19c-3-6.5-9.5-11-13.5-9.2-3.4 1.5-2.4 6.6 1.6 8.2 3.4 1.4 8 1.3 11.9 1z" fill={gd} />
            <path d="M33 19c3-6.5 9.5-11 13.5-9.2 3.4 1.5 2.4 6.6-1.6 8.2-3.4 1.4-8 1.3-11.9 1z" fill={g} />
            <rect x="12" y="29" width="40" height="28" rx="4" fill={g} />
            <rect x="12" y="29" width="40" height="5" fill={s.darker} opacity={0.25} />
            <rect x="8" y="19" width="48" height="11" rx="3.5" fill={gd} />
            <rect x="8" y="19" width="48" height="5" rx="2.5" fill="#fff" opacity={0.2} />
            <rect x="28.5" y="19" width="7" height="38" fill={s.tint} />
            <rect x="28.5" y="19" width="2.4" height="38" fill="#fff" opacity={0.7} />
          </g>
        </>
      );
    case "clock":
      return (
        <>
          <Shadow s={s} cy={59} rx={18} />
          <g filter={f}>
            <circle cx="32" cy="31" r="25" fill={g} />
            <circle cx="32" cy="31" r="19.5" fill="#fff" />
            <circle cx="32" cy="31" r="19.5" fill="none" stroke={s.darker} strokeOpacity={0.2} strokeWidth={1.2} />
            {[0, 90, 180, 270].map((a) => <rect key={a} x="31" y="13.5" width="2" height="4" rx="1" fill={s.dark} transform={`rotate(${a} 32 31)`} />)}
            <path d="M32 20v11l8 4.5" fill="none" stroke={s.darker} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="31" r="2.6" fill={s.base} />
            <path d="M14 22a20 20 0 0 1 22-14.5" fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.6} strokeLinecap="round" />
          </g>
        </>
      );
    case "headset":
      return (
        <g filter={f}>
          <Extruded s={s} ids={ids} width={2.3}>
            <path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z" />
            <path d="M21 16v2a4 4 0 0 1-4 4h-5" />
          </Extruded>
        </g>
      );
    case "percent":
      return (
        <g filter={f}>
          <Extruded s={s} ids={ids} width={2.7}>
            <path d="M19 5 5 19" />
            <circle cx="6.5" cy="6.5" r="2.5" />
            <circle cx="17.5" cy="17.5" r="2.5" />
          </Extruded>
        </g>
      );
    default:
      return null;
  }
}

type Props = {
  id: string;
  style: BenefitIconStyle;
  color: string;
  /** Tamanho do ícone em px (o selo circular é proporcional). */
  size: number;
  /** Compact footprint for payment headers and the current information cards. */
  compact?: boolean | undefined;
  /** Fundo do selo circular (estilos minimalista e 3D). */
  badgeBg?: string | undefined;
  /** Acabamento dos ícones minimalistas de Informações e Garantias. */
  finish?: "luminous" | undefined;
  className?: string | undefined;
};

/**
 * Ícone do Card de benefícios. "line" = traço simples; "minimal" = traço fino em selo circular premium;
 * "3d" = desenho vetorial tridimensional (gradientes, reflexos e sombra). Tudo em SVG inline: nítido em
 * qualquer tamanho e sem requisições extras de imagem.
 */
export function BenefitIcon({ id, style, color, size, badgeBg, finish, className, compact = false }: Props) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const s = benefitShades(color);

  if (style === "line") {
    const Icon = minimalBenefitIcon(id);
    return <Icon size={size} strokeWidth={INFO_ICON_STROKE} className={`shrink-0 ${className ?? ""}`} style={{ color }} />;
  }

  const disc = compact ? size : Math.round(size * 1.85);
  const bg = badgeBg ?? "#ffffff";
  const use3d = style === "3d" && hasBenefit3d(id);
  const luminous = style === "minimal" && finish === "luminous";
  const badge: CSSProperties = {
    width: disc, height: disc,
    background: use3d
      ? `radial-gradient(circle at 34% 26%, #ffffff 0%, ${bg} 46%, ${benefitShadesTint(bg, s.tint)} 100%)`
      : `radial-gradient(circle at 50% 35%, ${bg} 0%, ${bg} 55%, ${benefitShadesTint(bg, s.tint)} 100%)`,
    boxShadow: use3d
      ? `0 10px 18px -12px ${s.dark}99, 0 2px 5px -2px ${s.dark}40, inset 0 1px 0 #ffffff, inset 0 -3px 6px ${s.tint}`
      : `0 6px 14px -10px ${s.dark}80, inset 0 0 0 1px ${s.tint}`,
  };

  if (luminous) {
    badge.background = `linear-gradient(145deg, ${mixHex(color, "#ffffff", 0.32)}, ${color} 55%, ${s.dark})`;
    badge.border = `1px solid ${bg}`;
    badge.boxShadow = `0 5px 13px ${color}3b, inset 0 1px 1px #ffffff99, inset 0 -1px 1px ${s.darker}24`;
  }

  if (!use3d) {
    const Icon = minimalBenefitIcon(id);
    return (
      <span aria-hidden="true" data-benefit-icon="minimal" data-benefit-finish={luminous ? "luminous" : undefined} className={`grid shrink-0 place-items-center rounded-full ${className ?? ""}`} style={badge}>
        <Icon size={compact ? Math.round(size * 0.65) : size} strokeWidth={luminous ? 1.8 : 1.5} style={{ color: luminous ? "#ffffff" : color }} />
      </span>
    );
  }

  const ids: Ids = {
    g: `${raw}g`, gd: `${raw}gd`, gl: `${raw}gl`, gs: `${raw}gs`, metal: `${raw}m`, tire: `${raw}t`, glass: `${raw}gx`, gold: `${raw}au`, sh: `${raw}sh`, clip: `${raw}c`,
  };
  const px = Math.round(size * (compact ? 0.92 : 1.18));
  return (
    <span data-benefit-icon="3d" className={`grid shrink-0 place-items-center rounded-full ${className ?? ""}`} style={badge}>
      <svg width={px} height={px} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={ids.g} gradientUnits="userSpaceOnUse" x1="12" y1="6" x2="52" y2="60">
            <stop offset="0" stopColor={s.light} /><stop offset="0.5" stopColor={s.base} /><stop offset="1" stopColor={s.dark} />
          </linearGradient>
          <linearGradient id={ids.gd} gradientUnits="userSpaceOnUse" x1="14" y1="8" x2="50" y2="60">
            <stop offset="0" stopColor={s.base} /><stop offset="1" stopColor={s.darker} />
          </linearGradient>
          <linearGradient id={ids.gs} gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22">
            <stop offset="0" stopColor={s.light} /><stop offset="0.55" stopColor={s.base} /><stop offset="1" stopColor={s.dark} />
          </linearGradient>
          <linearGradient id={ids.gl} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.5" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={ids.metal} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f4f4f7" /><stop offset="0.55" stopColor="#b9b9c2" /><stop offset="1" stopColor="#74747d" />
          </linearGradient>
          <radialGradient id={ids.tire} cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#4a4a52" /><stop offset="1" stopColor="#141417" />
          </radialGradient>
          <linearGradient id={ids.glass} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor={s.lighter} />
          </linearGradient>
          <linearGradient id={ids.gold} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fbe3a0" /><stop offset="0.5" stopColor="#e2b553" /><stop offset="1" stopColor="#b98a2c" />
          </linearGradient>
          <filter id={ids.sh} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="1.6" stdDeviation="1.4" floodColor={s.darker} floodOpacity="0.32" />
          </filter>
          <clipPath id={ids.clip}><rect x="6" y="20" width="50" height="33" rx="5.5" /></clipPath>
        </defs>
        {shape3d(id, s, ids)}
      </svg>
    </span>
  );
}

/** Borda interna do selo: leve tom da cor do ícone sobre o fundo escolhido. */
function benefitShadesTint(bg: string, tint: string): string {
  return bg.toLowerCase() === "#ffffff" ? tint : bg;
}

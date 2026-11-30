import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Bookmark, Check, ChevronDown, Eye, ImageOff, Loader2, Monitor, RotateCcw, Save, SlidersHorizontal, Smartphone, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { StoreDraft } from "@/components/admin/StorePageManager";
import { listAdminPreviewProducts } from "@/lib/admin.functions";
import { desktopTypography } from "@/lib/store-desktop-typography";
import { brl } from "@/lib/format";
import { defaultPreviewProduct, previewComparePrice, previewImage, previewName, previewSummary, type FontsPreviewProduct } from "@/lib/fonts-preview";
import {
  CURRENT_FONT, FONT_FAMILIES, FONT_OPTIONS, ROLE_INFO, SUGGESTED_TYPOGRAPHY, TYPOGRAPHY_ROLES,
  effectiveProductTitle, findFontFamily, findFontOption, hasAppliedTypography, pickRoles, typographyFontsHref,
  type SavedCombination, type StoreTypography, type TypographyRole, type TypographyRoleSettings, type TypographyRoles,
} from "@/lib/store-fonts";

type Device = "desktop" | "mobile";
type Full = Record<TypographyRole, TypographyRoleSettings>;

/** Fontes usadas hoje pela vitrine quando nenhum papel foi configurado. */
const CURRENT_STACK: Record<TypographyRole, string> = { heading: "var(--font-sn-display)", product_title: "var(--font-sn-display)", subheading: "var(--font-sn-body)", body: "var(--font-sn-body)", price: "var(--font-sn-display)", button: "var(--font-sn-display)" };
const BASE: Record<TypographyRole, { weight: number; line: number; desktop: number; mobile: number }> = {
  heading: { weight: 700, line: 1.3, desktop: 24, mobile: 20 },
  product_title: { weight: 700, line: 1.35, desktop: 24, mobile: 20 },
  subheading: { weight: 500, line: 1.4, desktop: 18, mobile: 16 },
  body: { weight: 400, line: 1.6, desktop: 15, mobile: 14 },
  price: { weight: 700, line: 1.1, desktop: 30, mobile: 24 },
  button: { weight: 600, line: 1.2, desktop: 16, mobile: 14 },
};

function fill(roles: TypographyRoles): Full {
  return { heading: roles.heading ?? { font: CURRENT_FONT }, product_title: roles.product_title ?? { font: CURRENT_FONT }, subheading: roles.subheading ?? { font: CURRENT_FONT }, body: roles.body ?? { font: CURRENT_FONT }, price: roles.price ?? { font: CURRENT_FONT }, button: roles.button ?? { font: CURRENT_FONT } };
}
function initial(t: StoreTypography | undefined): Full { return hasAppliedTypography(t) ? fill(pickRoles(t)) : fill(SUGGESTED_TYPOGRAPHY); }
/** Nome do produto na prévia: mesma resolução da loja ("Título do produto" ou herda os títulos); tamanho segue o dos títulos. */
function productTitleStyle(roles: Full, device: Device): CSSProperties {
  const { family, weight, italic } = effectiveProductTitle(roles), base = BASE.product_title;
  return {
    fontFamily: family?.stack ?? CURRENT_STACK.product_title,
    fontWeight: weight ?? base.weight,
    fontSize: roles.heading.size ?? base[device],
    lineHeight: roles.heading.line_height ?? base.line,
    letterSpacing: roles.heading.letter_spacing !== undefined ? `${roles.heading.letter_spacing}em` : undefined,
    fontStyle: italic ? "italic" : "normal",
  };
}
function roleStyle(role: TypographyRole, r: TypographyRoleSettings, device: Device): CSSProperties {
  const option = findFontOption(r.font), family = findFontFamily(option.family), base = BASE[role];
  return {
    fontFamily: family?.stack ?? CURRENT_STACK[role],
    fontWeight: r.weight ?? option.weight ?? base.weight,
    fontSize: r.size ?? base[device],
    lineHeight: r.line_height ?? base.line,
    letterSpacing: r.letter_spacing !== undefined ? `${r.letter_spacing}em` : undefined,
    fontStyle: r.italic && (!family || family.italic) ? "italic" : "normal",
  };
}
function summary(roles: TypographyRoles) { return TYPOGRAPHY_ROLES.map(role => findFontOption(roles[role]?.font).label.replace("Fonte atual da loja", "Atual")).join(" · "); }

export function FontsCenter({ storeId, draft, onSave, onSaveCombinations }: { storeId: string; draft: StoreDraft; onSave: (roles: StoreTypography) => void; onSaveCombinations: (saved: SavedCombination[]) => void }) {
  const typography = draft.home?.typography;
  const [source, setSource] = useState<'checkout' | 'custom'>(typography?.source ?? 'checkout');
  const applied = hasAppliedTypography(typography);
  const [roles, setRoles] = useState<Full>(() => initial(typography));
  const [device, setDevice] = useState<Device>("desktop");
  const [target, setTarget] = useState<TypographyRole>("heading");
  const [advancedRole, setAdvancedRole] = useState<TypographyRole>("heading");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false), [name, setName] = useState(""), [confirmReplace, setConfirmReplace] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const saved = typography?.saved ?? [];
  const dirty = JSON.stringify(roles) !== JSON.stringify(initial(typography)) || !applied || source !== (typography?.source ?? 'checkout');
  const fontsHref = useMemo(() => typographyFontsHref(undefined, FONT_FAMILIES.map(f => f.id)), []);

  function setRole(role: TypographyRole, patch: Partial<TypographyRoleSettings>) {
    setRoles(current => {
      const next = { ...current[role], ...patch } as TypographyRoleSettings & Record<string, unknown>;
      for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
      return { ...current, [role]: next };
    });
  }
  function selectFont(role: TypographyRole, font: string) {
    const family = findFontFamily(findFontOption(font).family);
    // Peso/itálico escolhidos que a nova família não suporta voltam ao padrão.
    setRole(role, { font, weight: family && roles[role].weight && !family.weights.includes(roles[role].weight!) ? undefined : roles[role].weight, italic: family && !family.italic ? undefined : roles[role].italic });
  }
  function save() { onSave({ ...roles, source }); toast.success("Fontes salvas no rascunho. Clique em Publicar para aplicar na loja."); }
  function storeCombination(replace: boolean) {
    const clean = name.trim();
    if (!clean) return;
    const existing = saved.find(c => c.name.toLocaleLowerCase("pt-BR") === clean.toLocaleLowerCase("pt-BR"));
    if (existing && !replace) { setConfirmReplace(true); return; }
    const item: SavedCombination = { id: existing?.id ?? crypto.randomUUID().slice(0, 12), name: clean, roles: { ...roles } };
    onSaveCombinations(existing ? saved.map(c => c.id === existing.id ? item : c) : [...saved, item].slice(-30));
    setSaveOpen(false); setConfirmReplace(false); setName("");
    toast.success(existing ? `Combinação “${clean}” substituída.` : `Combinação “${clean}” salva.`);
  }

  return (
    <div className="fonts-center min-h-full bg-fonts-surface px-4 py-5 text-foreground sm:px-6 lg:px-8 lg:py-7">
      {fontsHref && <link rel="stylesheet" href={fontsHref} />}
      <div className="mx-auto max-w-[1240px] space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="flex items-baseline gap-3 text-[28px] font-bold tracking-tight text-foreground sm:text-[32px]"><span className="text-fonts-wine" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>Aa</span>Fontes</h1>
            <p className="mt-1 text-[14px] text-muted-foreground sm:text-[15px]">Defina as fontes da sua loja e personalize a tipografia dos títulos, textos, preços e botões.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-11 rounded-lg border-border bg-card px-4 text-[14px] font-semibold" onClick={() => setPreviewOpen(true)}><Eye size={18} />Pré-visualizar na loja</Button>
            <Button className="h-11 rounded-lg bg-fonts-wine px-4 text-[14px] font-semibold text-fonts-wine-foreground hover:bg-fonts-wine/90" disabled={!dirty} onClick={save}><Save size={18} />Salvar alterações</Button>
          </div>
        </header>
        <section className="rounded-lg border border-border bg-card p-4 space-y-2">
          <label className="text-sm font-semibold" htmlFor="store-font-source">Padrão de tipografia da loja</label>
          <select id="store-font-source" value={source} onChange={e => setSource(e.target.value as 'checkout' | 'custom')} className="block w-full rounded-md border border-border bg-card p-3 text-sm">
            <option value="checkout">Usar o estilo do checkout (recomendado)</option>
            <option value="custom">Usar minhas fontes personalizadas</option>
          </select>
          <p className="text-sm text-muted-foreground">O padrão do checkout organiza as fontes no celular e no computador. Para aplicar as escolhas abaixo, selecione fontes personalizadas, salve e publique.</p>
        </section>
        {!applied && source === 'custom' && <p className="rounded-lg border border-fonts-wine/20 bg-fonts-wine-soft px-4 py-2.5 text-[13px] text-fonts-wine">Sugestão inicial exibida apenas na pré-visualização. A loja continua com as fontes atuais até você salvar e publicar.</p>}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border px-6 py-5">
              <h2 className="text-[18px] font-bold">Configuração da tipografia</h2>
              {dirty && applied && <span className="rounded-full bg-fonts-wine-soft px-2.5 py-1 text-[11px] font-semibold text-fonts-wine">Alterações não salvas</span>}
            </div>
            <div className="divide-y divide-border px-6">
              {TYPOGRAPHY_ROLES.map(role => (
                <div key={role} className="grid items-center gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_240px]">
                  <div className="min-w-0"><p className="text-[15px] font-bold">{ROLE_INFO[role].label}</p><p className="mt-0.5 text-[13px] text-muted-foreground">{ROLE_INFO[role].hint}</p></div>
                  <div className="space-y-2">
                    <Select value={roles[role].font} onValueChange={font => { selectFont(role, font); setTarget(role); }}>
                      <SelectTrigger aria-label={`Selecionar fonte: ${ROLE_INFO[role].short}`} className="h-12 rounded-lg bg-card px-4 text-[15px]"><SelectValue placeholder="Selecionar fonte" /></SelectTrigger>
                      <SelectContent>{FONT_OPTIONS.map(o => { const f = findFontFamily(o.family); return <SelectItem key={o.id} value={o.id}><span style={{ fontFamily: f?.stack, fontWeight: o.weight }}>{role === "product_title" && o.id === CURRENT_FONT ? "Mesma fonte dos títulos" : o.label}</span></SelectItem>; })}</SelectContent>
                    </Select>
                    {role === "product_title" && <WeightSelect role={role} value={roles.product_title} roles={roles} onChange={weight => { setRole("product_title", { weight }); setTarget("product_title"); }} />}
                  </div>
                </div>
              ))}
            </div>
            <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="border-t border-border">
              <CollapsibleTrigger asChild><button type="button" className="flex w-full items-center gap-2 px-6 py-4 text-left text-[14px] font-semibold text-fonts-wine"><SlidersHorizontal size={16} />Ajustes avançados<ChevronDown size={16} className={`ml-auto transition-transform ${advancedOpen ? "rotate-180" : ""}`} /></button></CollapsibleTrigger>
              <CollapsibleContent className="space-y-4 px-6 pb-6">
                <RoleTabs value={advancedRole} onChange={setAdvancedRole} />
                <AdvancedControls role={advancedRole} value={roles[advancedRole]} onChange={patch => setRole(advancedRole, patch)} />
              </CollapsibleContent>
            </Collapsible>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between px-6 py-4">
              <h2 className="text-[18px] font-bold">Pré-visualização</h2>
              <DeviceToggle value={device} onChange={setDevice} />
            </div>
            <TypographyPreview storeId={storeId} roles={source === "checkout" ? { ...desktopTypography(draft.home?.new_checkout), heading: { ...desktopTypography(draft.home?.new_checkout).heading, size: device === "desktop" ? 32 : 22, line_height: 1.35 } } : roles} device={device} />
          </section>
        </div>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-[18px] font-bold">Biblioteca de fontes</h2><p className="mt-1 text-[14px] text-muted-foreground">Escolha uma fonte e aplique com um clique no elemento selecionado.</p></div>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground"><span>Aplicar em:</span><RoleTabs value={target} onChange={setTarget} compact /></div>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {FONT_FAMILIES.map(family => {
              const selected = findFontOption(roles[target].font).family === family.id;
              return (
                <button key={family.id} type="button" aria-pressed={selected} onClick={() => selectFont(target, family.id)}
                  className={`relative flex min-h-[150px] items-center gap-5 rounded-xl border p-5 text-left transition-colors ${selected ? "border-fonts-wine bg-fonts-wine-soft" : "border-border bg-card hover:border-fonts-wine/40"}`}>
                  <span className={`shrink-0 text-[56px] leading-none ${selected ? "text-fonts-wine" : "text-foreground"}`} style={{ fontFamily: family.stack, fontWeight: (selected ? roles[target].weight ?? findFontOption(roles[target].font).weight : undefined) ?? (family.sample === "serif" ? 600 : 500) }}>Aa</span>
                  <span className="min-w-0 border-l border-border pl-5 pr-5">
                    <span className={`block text-[20px] font-bold ${selected ? "text-fonts-wine" : "text-foreground"}`} style={{ fontFamily: family.stack }}>{family.name}</span>
                    <span className="mt-2 block text-[13.5px] leading-snug text-muted-foreground">{family.description}</span>
                    {family.source && <span className="mt-2 block text-[12px] font-semibold text-muted-foreground/80">{family.source}</span>}
                  </span>
                  <span aria-hidden className={`absolute right-4 top-4 grid size-5 place-items-center rounded-full border-2 ${selected ? "border-fonts-wine" : "border-muted-foreground/50"}`}>{selected && <span className="size-2.5 rounded-full bg-fonts-wine" />}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="text-[15px] font-bold">Combinações salvas</h3><p className="text-[13px] text-muted-foreground">Ficam no rascunho e acompanham a loja depois de publicar.</p></div>
              <Button variant="outline" className="rounded-lg" onClick={() => { setName(""); setConfirmReplace(false); setSaveOpen(true); }}><Bookmark size={16} />Salvar combinação</Button>
            </div>
            {saved.length ? <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{saved.map(c => (
              <li key={c.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold">{c.name}</p><p className="truncate text-[12px] text-muted-foreground">{summary(c.roles)}</p></div>
                {removing === c.id ? <>
                  <Button size="sm" variant="destructive" onClick={() => { onSaveCombinations(saved.filter(s => s.id !== c.id)); setRemoving(null); }}>Excluir</Button>
                  <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>Cancelar</Button>
                </> : <>
                  <Button size="sm" variant="outline" onClick={() => { setRoles(fill(c.roles)); toast.success(`“${c.name}” carregada na pré-visualização.`); }}><Check size={14} />Usar</Button>
                  <Button size="icon" variant="ghost" className="size-8" aria-label={`Excluir ${c.name}`} onClick={() => setRemoving(c.id)}><Trash2 size={14} /></Button>
                </>}
              </li>
            ))}</ul> : <p className="mt-4 text-[13px] text-muted-foreground">Nenhuma combinação salva ainda.</p>}
          </div>
        </section>
      </div>

      <Dialog open={saveOpen} onOpenChange={open => { setSaveOpen(open); if (!open) setConfirmReplace(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Salvar combinação</DialogTitle><DialogDescription>{summary(roles)}</DialogDescription></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); storeCombination(false); }} className="space-y-3">
            <Input autoFocus value={name} maxLength={40} placeholder="Ex.: Elegante, Moderna, Minimalista" onChange={e => { setName(e.target.value); setConfirmReplace(false); }} aria-label="Nome da combinação" />
            {confirmReplace && <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-destructive">Já existe uma combinação com esse nome. Deseja substituí-la?</p>}
            <DialogFooter>
              {confirmReplace ? <Button type="button" variant="destructive" onClick={() => storeCombination(true)}>Substituir</Button> : <Button type="submit" disabled={!name.trim()} className="bg-fonts-wine text-fonts-wine-foreground hover:bg-fonts-wine/90">Salvar</Button>}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <StorePreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} draft={draft} roles={roles} source={source} />
    </div>
  );
}

function RoleTabs({ value, onChange, compact }: { value: TypographyRole; onChange: (role: TypographyRole) => void; compact?: boolean }) {
  return <div role="tablist" className="inline-flex flex-wrap rounded-lg border border-border bg-muted/40 p-0.5">{TYPOGRAPHY_ROLES.map(role => (
    <button key={role} type="button" role="tab" aria-selected={value === role} onClick={() => onChange(role)} className={`rounded-md px-3 ${compact ? "py-1 text-[12px]" : "py-1.5 text-[13px]"} font-semibold transition-colors ${value === role ? "bg-card text-fonts-wine shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{ROLE_INFO[role].short}</button>
  ))}</div>;
}

function DeviceToggle({ value, onChange }: { value: Device; onChange: (d: Device) => void }) {
  return <div className="flex items-center gap-1.5">{(["desktop", "mobile"] as const).map(d => (
    <button key={d} type="button" aria-label={d === "desktop" ? "Visualizar no computador" : "Visualizar no celular"} aria-pressed={value === d} onClick={() => onChange(d)} className={`grid size-11 place-items-center rounded-lg border transition-colors ${value === d ? "border-transparent bg-fonts-wine-soft text-fonts-wine" : "border-border bg-card text-foreground hover:bg-muted/50"}`}>{d === "desktop" ? <Monitor size={20} /> : <Smartphone size={20} />}</button>
  ))}</div>;
}

function AdjustRow({ label, display, value, min, max, step, fallback, onChange }: { label: string; display: string; value: number | undefined; min: number; max: number; step: number; fallback: number; onChange: (v: number | undefined) => void }) {
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2 text-[13px]"><span className="font-semibold">{label}</span><span className="flex items-center gap-2 text-muted-foreground">{value === undefined ? "Atual" : display}{value !== undefined && <button type="button" aria-label={`Restaurar ${label}`} onClick={() => onChange(undefined)} className="text-fonts-wine"><RotateCcw size={13} /></button>}</span></div>
    <Slider min={min} max={max} step={step} value={[value ?? fallback]} onValueChange={([v]) => onChange(v)} aria-label={label} />
  </div>;
}

function AdvancedControls({ role, value, onChange }: { role: TypographyRole; value: TypographyRoleSettings; onChange: (patch: Partial<TypographyRoleSettings>) => void }) {
  const option = findFontOption(value.font), family = findFontFamily(option.family), base = BASE[role];
  const weights = family?.weights ?? [400, 500, 600, 700, 800];
  const titleOnly = role === "product_title";
  return <div className="space-y-5">
    {titleOnly && <p className="text-[12px] text-muted-foreground">O nome do produto mantém o tamanho de cada local (página e cards). Aqui você escolhe peso e estilo; sem escolha, segue os títulos.</p>}
    <p className="text-[12px] text-muted-foreground">Somente o que você ajustar aqui muda na loja. “Atual” mantém os tamanhos e pesos de cada seção.</p>
    {!titleOnly && <AdjustRow label="Tamanho da fonte" display={`${value.size} px`} value={value.size} min={10} max={96} step={1} fallback={base.desktop} onChange={v => onChange({ size: v })} />}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1.5 text-[13px] font-semibold">Peso da fonte
        <Select value={value.weight ? String(value.weight) : "current"} onValueChange={v => onChange({ weight: v === "current" ? undefined : Number(v) })}>
          <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="current">{option.weight ? `Padrão (${option.weight})` : "Atual"}</SelectItem>{weights.map(w => <SelectItem key={w} value={String(w)}><span style={{ fontFamily: family?.stack, fontWeight: w }}>{family ? `${family.name} ` : ""}{WEIGHT_NAMES[w] ?? w} ({w})</span></SelectItem>)}</SelectContent>
        </Select>
      </label>
      <label className="space-y-1.5 text-[13px] font-semibold">Estilo
        <Select value={value.italic === undefined ? "current" : value.italic ? "italic" : "normal"} onValueChange={v => onChange({ italic: v === "current" ? undefined : v === "italic" })}>
          <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="current">Atual</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="italic" disabled={!!family && !family.italic}>Itálico</SelectItem></SelectContent>
        </Select>
      </label>
    </div>
    {!titleOnly && <>
    <AdjustRow label="Altura da linha" display={(value.line_height ?? 0).toFixed(2)} value={value.line_height} min={0.8} max={2.5} step={0.05} fallback={base.line} onChange={v => onChange({ line_height: v === undefined ? undefined : Math.round(v * 100) / 100 })} />
    <AdjustRow label="Espaçamento entre letras" display={`${(value.letter_spacing ?? 0).toFixed(2)} em`} value={value.letter_spacing} min={-0.1} max={0.3} step={0.01} fallback={0} onChange={v => onChange({ letter_spacing: v === undefined ? undefined : Math.round(v * 100) / 100 })} />
    </>}
  </div>;
}
const WEIGHT_NAMES: Record<number, string> = { 300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black" };

/** Peso do nome do produto; "Padrão" segue os títulos (ou o peso próprio da fonte escolhida). */
function WeightSelect({ value, roles, onChange }: { role: "product_title"; value: TypographyRoleSettings; roles: Full; onChange: (weight: number | undefined) => void }) {
  const own = findFontFamily(findFontOption(value.font).family);
  const family = own ?? findFontFamily(findFontOption(roles.heading.font).family);
  const inherited = effectiveProductTitle({ ...roles, product_title: { ...value, weight: undefined } }).weight;
  const weights = family?.weights ?? [400, 500, 600, 700, 800];
  return <Select value={value.weight ? String(value.weight) : "current"} onValueChange={v => onChange(v === "current" ? undefined : Number(v))}>
    <SelectTrigger aria-label="Peso do título do produto" className="h-10 rounded-lg bg-card px-4 text-[14px]"><SelectValue /></SelectTrigger>
    <SelectContent>
      <SelectItem value="current">{own ? "Peso padrão da fonte" : "Mesmo peso dos títulos"}{inherited ? ` (${inherited})` : ""}</SelectItem>
      {weights.map(w => <SelectItem key={w} value={String(w)}><span style={{ fontFamily: family?.stack, fontWeight: w }}>{WEIGHT_NAMES[w] ?? w} ({w})</span></SelectItem>)}
    </SelectContent>
  </Select>;
}

/** Prévia com um produto real da loja selecionada (somente leitura). Reflete as fontes em edição antes de salvar. */
function TypographyPreview({ storeId, roles, device }: { storeId: string; roles: Full; device: Device }) {
  const listFn = useServerFn(listAdminPreviewProducts);
  const { data, isLoading, isError } = useQuery({ queryKey: ["fonts-preview-products", storeId], enabled: !!storeId, staleTime: 60_000, queryFn: () => listFn({ data: { store_id: storeId } }) });
  const products = useMemo(() => (data ?? []) as unknown as FontsPreviewProduct[], [data]);
  const [selectedId, setSelectedId] = useState("");
  const product = products.find(p => p.id === selectedId) ?? defaultPreviewProduct(products);
  const mobile = device === "mobile";

  const picker = <label className="block border-b border-border px-6 pb-4 text-[13px] font-semibold">
    Selecionar produto para pré-visualização
    <Select value={product?.id ?? ""} onValueChange={setSelectedId} disabled={!products.length}>
      <SelectTrigger aria-label="Selecionar produto para pré-visualização" className="mt-1.5 h-11 rounded-lg bg-card text-[14px] font-normal"><SelectValue placeholder={isLoading ? "Carregando produtos…" : "Nenhum produto cadastrado"} /></SelectTrigger>
      <SelectContent>{products.map(p => <SelectItem key={p.id} value={p.id}>{previewName(p)}{p.active ? "" : " (inativo)"}</SelectItem>)}</SelectContent>
    </Select>
  </label>;

  if (isLoading) return <>{picker}<div className="grid min-h-[320px] place-items-center bg-fonts-preview"><Loader2 className="animate-spin text-fonts-wine" /></div></>;
  if (isError || !product) return <>{picker}<div className="grid min-h-[320px] place-items-center bg-fonts-preview px-6 text-center text-[14px] text-muted-foreground">{isError ? "Não foi possível carregar os produtos desta loja." : "Nenhum produto cadastrado nesta loja. Cadastre um produto para ver a prévia."}</div></>;

  const image = previewImage(product), compare = previewComparePrice(product), summary = previewSummary(product), name = previewName(product);
  const pad = mobile ? "px-4 py-2.5" : "px-6 py-3";
  const photo = <div className="flex aspect-square w-full items-center justify-center overflow-hidden bg-card">
    {image ? <img src={image} alt={name} loading="lazy" className="h-full w-full object-contain" /> : <span className="flex flex-col items-center gap-2 text-[12px] text-muted-foreground"><ImageOff size={22} />Produto sem foto</span>}
  </div>;
  const info = <div className="min-w-0">
    <h1 data-product-title className="break-words text-foreground" style={productTitleStyle(roles, device)}>{name}</h1>
    {product.subtitle && <h5 className="mt-2 break-words text-foreground/75" style={roleStyle("subheading", roles.subheading, device)}>{product.subtitle}</h5>}
    <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span data-price className="text-foreground" style={roleStyle("price", roles.price, device)}>{brl(product.price)}</span>
      {compare !== null && <span data-price className="text-muted-foreground line-through" style={{ ...roleStyle("price", roles.price, device), fontSize: Math.round(Number(roleStyle("price", roles.price, device).fontSize) * 0.7) }}>{brl(compare)}</span>}
    </div>
    <div className={`mt-4 flex gap-2 ${mobile ? "flex-col" : "flex-wrap"}`}>
      <button type="button" tabIndex={-1} className={`inline-flex items-center justify-center gap-2 rounded-lg bg-fonts-wine text-fonts-wine-foreground ${pad}`} style={roleStyle("button", roles.button, device)}>Comprar agora<ArrowRight size={mobile ? 16 : 18} /></button>
      <button type="button" tabIndex={-1} className={`inline-flex items-center justify-center rounded-lg border border-fonts-wine text-fonts-wine ${pad}`} style={roleStyle("button", roles.button, device)}>Adicionar ao carrinho</button>
    </div>
    {summary && <p className="mt-4 break-words text-muted-foreground" style={roleStyle("body", roles.body, device)}>{summary}</p>}
  </div>;

  if (mobile) return <>{picker}<div className="flex justify-center bg-fonts-preview px-4 py-6">
    <div className="w-[320px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-foreground/85 bg-card shadow-lg">
      {photo}
      <div className="px-5 pb-7 pt-5">{info}</div>
    </div>
  </div></>;
  return <>{picker}<div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-8 bg-fonts-preview p-8">
    <div className="overflow-hidden rounded-xl border border-border shadow-sm">{photo}</div>
    {info}
  </div></>;
}

/** Abre a vitrine real (prévia privada) com a tipografia em edição, sem salvar nem publicar. */
function StorePreviewDialog({ open, onOpenChange, draft, roles, source }: { source: "checkout" | "custom"; open: boolean; onOpenChange: (o: boolean) => void; draft: StoreDraft; roles: Full }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [ready, setReady] = useState(false);
  const store = useMemo(() => ({ ...draft, home: { ...draft.home, typography: { ...(draft.home?.typography ?? {}), ...roles, source } } }), [draft, roles, source]);
  function send() { frame.current?.contentWindow?.postMessage({ type: "theme-editor:update", state: { store, pageId: "home", productSlug: "", device, selected: "" } }, window.location.origin); }
  useEffect(() => {
    if (!open) { setReady(false); return; }
    function receive(event: MessageEvent) { if (event.origin === window.location.origin && event.source === frame.current?.contentWindow && event.data?.type === "theme-editor:ready") setReady(true); }
    window.addEventListener("message", receive); return () => window.removeEventListener("message", receive);
  }, [open]);
  useEffect(() => { if (ready) send(); }, [ready, store, device]);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex h-[92dvh] max-w-[1200px] flex-col gap-3 p-4 sm:p-5">
      <DialogHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 pr-8">
        <div><DialogTitle>Pré-visualizar na loja</DialogTitle><DialogDescription>Prévia privada da página inicial. Nada é salvo ou publicado.</DialogDescription></div>
        <DeviceToggle value={device} onChange={setDevice} />
      </DialogHeader>
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden rounded-lg bg-muted/40 p-2">
        {open && <iframe ref={frame} src="/theme-preview" title="Prévia da loja com as fontes escolhidas" className={`h-full border border-border bg-card ${device === "mobile" ? "w-[390px] max-w-full rounded-lg" : "w-full rounded-md"}`} />}
      </div>
    </DialogContent>
  </Dialog>;
}

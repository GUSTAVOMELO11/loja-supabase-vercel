import { HexColorInput } from "./HexColorInput";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import type { HeaderGradientSettings } from "@/lib/header-gradient";

/** Both headers edit their own visual configuration through the same controls. */
export function HeaderGradientProperties({ value = {}, onChange }: { value?: HeaderGradientSettings | undefined; onChange: (patch: Partial<HeaderGradientSettings>) => void }) {
  const color = (key: "color1" | "color2" | "color3", label: string, fallback: string) => <label className="block space-y-1 text-xs font-medium"><span>{label}</span><div className="flex gap-2"><input type="color" aria-label={label} value={value[key] ?? fallback} onChange={e => onChange({ [key]: e.target.value })} className="size-8 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value[key] ?? fallback} onChange={v => onChange({ [key]: v })} className="flex-1" /></div></label>;
  return <div className="space-y-3 rounded-md border border-border p-3">
    <h3 className="text-xs font-bold">Linha de gradiente inferior</h3>
    <div className="flex items-center justify-between gap-2 text-xs"><span>Exibir linha de gradiente</span><Switch aria-label="Exibir linha de gradiente" checked={!!value.enabled} onCheckedChange={enabled => onChange({ enabled })} /></div>
    {value.enabled && <>
      {color("color1", "Cor 1", "#8815b2")}
      {color("color2", "Cor 2", "#e0218a")}
      {value.color3 ? <div className="flex items-end gap-2"><div className="flex-1">{color("color3", "Cor 3", "#ff9f1c")}</div><Button type="button" variant="ghost" size="sm" onClick={() => onChange({ color3: undefined })}>Remover cor 3</Button></div> : <Button type="button" variant="outline" size="sm" onClick={() => onChange({ color3: "#ff9f1c" })}>Adicionar cor 3</Button>}
      <label className="block space-y-2 text-xs font-medium"><span>Espessura · {value.thickness ?? 2}px</span><Slider aria-label="Espessura da linha" min={1} max={8} step={1} value={[value.thickness ?? 2]} onValueChange={v => onChange({ thickness: v[0] ?? 2 })} /></label>
      <div className="grid grid-cols-2 gap-2">{([["ltr", "Esquerda → direita"], ["rtl", "Direita → esquerda"]] as const).map(([direction, label]) => <Button key={direction} type="button" size="sm" variant="outline" aria-pressed={(value.direction ?? "ltr") === direction} onClick={() => onChange({ direction })}>{label}</Button>)}</div>
      <div className="flex items-center justify-between gap-2 text-xs"><span>Brilho contínuo</span><Switch aria-label="Brilho contínuo" checked={!!value.animated} onCheckedChange={animated => onChange({ animated })} /></div>
      {value.animated && <>
        <label className="block space-y-2 text-xs font-medium"><span>Velocidade do brilho · {value.speed ?? 4}s por ciclo</span><Slider aria-label="Velocidade do brilho" min={2} max={20} step={1} value={[value.speed ?? 4]} onValueChange={v => onChange({ speed: v[0] ?? 4 })} /></label>
        <p className="text-[11px] leading-relaxed text-muted-foreground">Menos segundos deixam o brilho mais rápido.</p>
      </>}
    </>}
  </div>;
}

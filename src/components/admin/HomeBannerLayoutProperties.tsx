import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { resolveBannerLayout, type BannerLayout } from '@/lib/home-banner-layout';
import type { HomeSettings } from '@/lib/product-types';

export function HomeBannerLayoutProperties({ home, setHome }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void }) {
  const layout = resolveBannerLayout(home);
  const set = (device: 'mobile' | 'desktop', patch: NonNullable<BannerLayout['mobile']>) => setHome({ banner_layout: { ...home.banner_layout, [device]: { ...home.banner_layout?.[device], ...patch } } });
  return <div className="space-y-4 border-b border-border py-4">
    <h4 className="text-xs font-semibold">Largura e espaçamento</h4>
    {(['mobile', 'desktop'] as const).map(device => {
      const name = device === 'mobile' ? 'Celular' : 'Computador';
      return <div key={device} className="space-y-3">
        <p className="text-xs font-semibold text-muted-foreground">{name}</p>
        <div className="flex items-center justify-between gap-2 text-xs"><span>Preencher as laterais</span><Switch aria-label={`Preencher as laterais — ${name}`} checked={layout[device].sides === 0} onCheckedChange={enabled => set(device, { sides: enabled ? 0 : 16 })} /></div>
        {([['sides', 'Espaço nas laterais'], ['top', 'Espaço superior'], ['bottom', 'Espaço inferior']] as const).map(([key, label]) => <div key={key} className="space-y-2">
          <p className="text-xs">{label} · {layout[device][key]}px</p>
          <Slider aria-label={`${label} — ${name}`} value={[layout[device][key]]} min={0} max={80} step={1} onValueChange={values => set(device, { [key]: values[0] ?? layout[device][key] })} />
        </div>)}
        <Button type="button" size="sm" variant="outline" className="text-xs" onClick={() => set(device, { sides: 0, top: 0, bottom: 0 })}>Zerar espaços — {name}</Button>
      </div>;
    })}
  </div>;
}
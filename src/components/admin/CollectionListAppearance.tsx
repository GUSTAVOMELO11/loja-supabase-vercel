import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { HexColorInput } from "./HexColorInput";
import {
  applyCollectionListModel,
  resolveCollectionList,
  type CollectionListConfig,
} from "@/lib/collection-list";
import type { HomeSettings } from "@/lib/product-types";

export function CollectionListAppearance({
  home,
  setHome,
}: {
  home: HomeSettings;
  setHome: (patch: Partial<HomeSettings>) => void;
}) {
  const look = resolveCollectionList(home.collection_list);
  const patch = (values: CollectionListConfig) =>
    setHome({ collection_list: { ...look, ...values, preset_version: 1 } });
  const color = (
    label: string,
    value: string,
    key: "background" | "text_color" | "icon_background" | "separator_color",
  ) => (
    <label className="block space-y-1 text-xs font-medium">
      <span>{label}</span>
      <span className="flex gap-2">
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(event) => patch({ [key]: event.target.value })}
          className="size-8 rounded border border-input"
        />
        <HexColorInput
          label={label}
          value={value}
          onChange={(v) => patch({ [key]: v })}
          className="min-w-0 flex-1"
        />
      </span>
    </label>
  );
  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <p className="text-xs font-semibold">Visual da lista</p>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["clean", "Clean"],
            ["classic", "Clássico"],
          ] as const
        ).map(([model, label]) => (
          <Button
            key={model}
            type="button"
            size="sm"
            variant={look.model === model ? "default" : "outline"}
            aria-pressed={look.model === model}
            onClick={() => setHome(applyCollectionListModel(home, model))}
          >
            {label}
          </Button>
        ))}
      </div>
      {look.model === "clean" && (
        <>
          <label className="flex items-center justify-between gap-2 text-xs">
            <span>Exibir título da lista</span>
            <Switch
              aria-label="Exibir título da lista"
              checked={look.show_title}
              onCheckedChange={(show_title) => patch({ show_title })}
            />
          </label>
          {look.show_title && (
            <label className="block space-y-1 text-xs font-medium">
              <span>Título da lista</span>
              <Input
                aria-label="Título da lista"
                maxLength={80}
                value={look.title}
                onChange={(event) => patch({ title: event.target.value })}
              />
            </label>
          )}
          {color("Fundo da lista", look.background, "background")}
          {color("Texto da lista", look.text_color, "text_color")}
          {color("Fundo dos círculos", look.icon_background, "icon_background")}
          <label className="flex items-center justify-between gap-2 text-xs">
            <span>Ícones com brilho</span>
            <Switch aria-label="Ícones com brilho" checked={look.finish==='luminous'} onCheckedChange={enabled=>patch({finish:enabled?'luminous':'standard'})}/>
          </label>
          <label className="flex items-center justify-between gap-2 text-xs">
            <span>Exibir divisórias suaves</span>
            <Switch
              aria-label="Exibir divisórias suaves"
              checked={look.separators}
              onCheckedChange={(separators) => patch({ separators })}
            />
          </label>
          {look.separators && color("Cor das divisórias", look.separator_color, "separator_color")}
        </>
      )}
    </div>
  );
}
